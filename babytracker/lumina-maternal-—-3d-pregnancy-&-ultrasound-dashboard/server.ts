import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import multer from 'multer';
import Database from 'better-sqlite3';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  BiometricMeasurements,
  PregnancyProfile,
  ReportAIExplanation,
  UltrasoundReport,
} from './src/types/pregnancy';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Ensure secure private storage directories exist
const DATA_DIR = path.resolve(process.cwd(), 'data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const DRAFTS_DIR = path.resolve(DATA_DIR, 'drafts');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });
fs.mkdirSync(DRAFTS_DIR, { recursive: true });

// Initialize SQLite database with strict WAL mode & parameterized statements
const db = new Database(path.join(DATA_DIR, 'pregnancy.db'));
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS pregnancy_profile (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    mother_name TEXT NOT NULL DEFAULT 'Clara',
    gestational_weeks INTEGER NOT NULL DEFAULT 24,
    gestational_days INTEGER NOT NULL DEFAULT 3,
    due_date TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS ultrasound_reports (
    id TEXT PRIMARY KEY,
    report_name TEXT NOT NULL,
    original_file_name TEXT NOT NULL,
    stored_file_name TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    file_size_bytes INTEGER NOT NULL,
    upload_date TEXT NOT NULL,
    measurements_json TEXT NOT NULL,
    ai_explanation_json TEXT
  );
`);

function computeDefaultDueDate(weeks: number, days: number): string {
  const remainingDays = 280 - (weeks * 7 + days);
  const dt = new Date();
  dt.setHours(0, 0, 0, 0);
  dt.setDate(dt.getDate() + remainingDays);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// Seed default profile if none exists (no fake ultrasound reports!)
const existingProfile = db.prepare('SELECT id FROM pregnancy_profile WHERE id = 1').get();
if (!existingProfile) {
  const defaultDueDate = computeDefaultDueDate(24, 3);
  db.prepare(
    `INSERT INTO pregnancy_profile (id, mother_name, gestational_weeks, gestational_days, due_date, updated_at)
     VALUES (1, ?, ?, ?, ?, ?)`,
  ).run('Clara', 24, 3, defaultDueDate, new Date().toISOString());
}

// Shared Gemini client (server-side only, never exposed to browser)
function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.',
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Validate magic bytes so disguised files cannot bypass MIME allowlist,
// while tolerating quirky browser-declared MIME strings and standard PDF leading bytes.
function detectValidatedMimeType(
  buffer: Buffer,
  _declaredMime: string,
): {
  mime: 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp';
  ext: '.pdf' | '.jpg' | '.png' | '.webp';
} | null {
  if (buffer.length < 8) return null;

  // PDF: %PDF- anywhere within the first 1024 bytes per PDF specification
  const pdfHeaderSlice = buffer.subarray(0, Math.min(buffer.length, 1024));
  if (pdfHeaderSlice.includes(Buffer.from('%PDF-'))) {
    return { mime: 'application/pdf', ext: '.pdf' };
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: 'image/jpeg', ext: '.jpg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mime: 'image/png', ext: '.png' };
  }

  // WebP: RIFF....WEBP
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mime: 'image/webp', ext: '.webp' };
  }

  return null;
}

function formatGeminiError(err: unknown, fallbackMessage: string): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  const lower = raw.toLowerCase();

  if (lower.includes('api_key_invalid') || lower.includes('api key not valid') || lower.includes('gemini_api_key')) {
    return {
      status: 400,
      message: 'Your Gemini API key appears invalid or missing. Please check Settings > Secrets and try again.',
    };
  }
  if (lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 403,
      message: 'Access to the AI analysis service was denied. Please check your Gemini API key in Settings > Secrets.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      message: 'The AI analysis service is temporarily busy (rate limit reached). Please wait a moment and try again.',
    };
  }
  if (lower.includes('timeout') || lower.includes('aborted') || lower.includes('deadline')) {
    return {
      status: 504,
      message: 'Analysis took too long. Please try again with a clearer image, smaller PDF, or pasted report text.',
    };
  }
  return { status: 500, message: fallbackMessage };
}

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      const isTransient =
        msg.includes('503') ||
        msg.includes('500') ||
        msg.includes('unavailable') ||
        msg.includes('econnreset') ||
        msg.includes('fetch failed');
      if (!isTransient || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 700 * attempt));
    }
  }
  throw lastErr;
}

// Safe path resolution with strict confinement check
function resolveConfinedPath(baseDir: string, fileName: string): string {
  const safeBase = path.resolve(baseDir);
  const resolved = path.resolve(safeBase, path.basename(fileName));
  if (!resolved.startsWith(safeBase + path.sep)) {
    throw new Error('Invalid file path');
  }
  return resolved;
}

function sanitizeDisplayFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._\-\s]/g, '_').slice(0, 120) || 'ultrasound-report';
}

function parseNullableNumber(value: unknown, min: number, max: number): number | null {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  if (!Number.isFinite(num) || num < min || num > max) return null;
  return Number(num.toFixed(2));
}

function parseNullableString(value: unknown, maxLen = 240): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || /^not available|n\/a|none|unknown|null$/i.test(trimmed)) return null;
  return trimmed.slice(0, maxLen);
}

function parseNullableDate(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  return null;
}

function normalizeMeasurements(input: Record<string, unknown>): BiometricMeasurements {
  const efwGrams = parseNullableNumber(input.efwGrams, 1, 7000);
  const rawSource = input.efwSource;
  const efwSource: 'extracted' | 'calculated_hadlock' | null =
    efwGrams == null
      ? null
      : rawSource === 'calculated_hadlock'
        ? 'calculated_hadlock'
        : 'extracted';

  return {
    scanDate: parseNullableDate(input.scanDate),
    gestationalAgeWeeks: parseNullableNumber(input.gestationalAgeWeeks, 4, 43) !== null
      ? Math.round(Number(input.gestationalAgeWeeks))
      : null,
    gestationalAgeDays: parseNullableNumber(input.gestationalAgeDays, 0, 6) !== null
      ? Math.round(Number(input.gestationalAgeDays))
      : null,
    bpdMm: parseNullableNumber(input.bpdMm, 5, 130),
    hcMm: parseNullableNumber(input.hcMm, 20, 450),
    acMm: parseNullableNumber(input.acMm, 20, 480),
    flMm: parseNullableNumber(input.flMm, 2, 110),
    crlMm: parseNullableNumber(input.crlMm, 2, 650),
    efwGrams: efwGrams !== null ? Math.round(efwGrams) : null,
    efwSource,
    fhrBpm: parseNullableNumber(input.fhrBpm, 60, 240) !== null
      ? Math.round(Number(input.fhrBpm))
      : null,
    placentalPosition: parseNullableString(input.placentalPosition, 160),
    amnioticFluid: parseNullableString(input.amnioticFluid, 160),
    rawNotes: parseNullableString(input.rawNotes, 600),
  };
}

// Temporary draft metadata store (backed by disk sidecar so drafts survive dev restarts)
interface PendingDraft {
  storedFileName: string;
  originalFileName: string;
  mimeType: 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp' | 'text/plain';
  fileSizeBytes: number;
  createdAt: number;
}
const pendingDrafts = new Map<string, PendingDraft>();

function saveDraftMeta(token: string, draft: PendingDraft) {
  pendingDrafts.set(token, draft);
  try {
    const metaPath = resolveConfinedPath(DRAFTS_DIR, `${token}.meta.json`);
    fs.writeFileSync(metaPath, JSON.stringify(draft), 'utf8');
  } catch {
    // non-fatal
  }
}

function getDraftMeta(token: string): PendingDraft | null {
  if (!/^[a-zA-Z0-9-]+$/.test(token)) return null;
  const cached = pendingDrafts.get(token);
  if (cached) return cached;
  try {
    const metaPath = resolveConfinedPath(DRAFTS_DIR, `${token}.meta.json`);
    if (fs.existsSync(metaPath)) {
      const parsed = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as PendingDraft;
      const filePath = resolveConfinedPath(DRAFTS_DIR, parsed.storedFileName);
      if (fs.existsSync(filePath)) {
        pendingDrafts.set(token, parsed);
        return parsed;
      }
    }
  } catch {
    // ignore corrupt meta
  }
  return null;
}

function removeDraftMeta(token: string, removeFile: boolean) {
  const draft = getDraftMeta(token);
  pendingDrafts.delete(token);
  try {
    const metaPath = resolveConfinedPath(DRAFTS_DIR, `${token}.meta.json`);
    if (fs.existsSync(metaPath)) fs.unlinkSync(metaPath);
    if (removeFile && draft) {
      const filePath = resolveConfinedPath(DRAFTS_DIR, draft.storedFileName);
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    }
  } catch {
    // ignore cleanup error
  }
}

function pruneStaleDrafts() {
  const cutoff = Date.now() - 45 * 60 * 1000;
  for (const [token, draft] of pendingDrafts.entries()) {
    if (draft.createdAt < cutoff) {
      removeDraftMeta(token, true);
    }
  }
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 15 * 1024 * 1024, // 15 MB max
    files: 1,
  },
});

const app = express();
app.use(express.json({ limit: '2mb' }));

// Security headers for API responses
app.use('/api', (_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');
  next();
});

// 1. GET /api/profile
app.get('/api/profile', (_req, res) => {
  try {
    const row = db
      .prepare(
        'SELECT id, mother_name, gestational_weeks, gestational_days, due_date, updated_at FROM pregnancy_profile WHERE id = 1',
      )
      .get() as {
      id: number;
      mother_name: string;
      gestational_weeks: number;
      gestational_days: number;
      due_date: string;
      updated_at: string;
    };

    const profile: PregnancyProfile = {
      id: row.id,
      motherName: row.mother_name,
      gestationalWeeks: row.gestational_weeks,
      gestationalDays: row.gestational_days,
      dueDate: row.due_date,
      updatedAt: row.updated_at,
    };
    res.json(profile);
  } catch (err) {
    console.error('Failed to read profile:', err);
    res.status(500).json({ error: 'Unable to load pregnancy profile.' });
  }
});

// 2. PUT /api/profile
app.put('/api/profile', (req, res) => {
  try {
    const body = req.body as Record<string, unknown>;
    const motherName = parseNullableString(body.motherName, 80) ?? 'Clara';
    const gestationalWeeks = parseNullableNumber(body.gestationalWeeks, 4, 42);
    const gestationalDays = parseNullableNumber(body.gestationalDays, 0, 6);
    const dueDate = parseNullableDate(body.dueDate);

    if (gestationalWeeks === null || gestationalDays === null || !dueDate) {
      res.status(400).json({
        error: 'Valid gestational weeks (4–42), days (0–6), and due date (YYYY-MM-DD) are required.',
      });
      return;
    }

    const now = new Date().toISOString();
    db.prepare(
      `UPDATE pregnancy_profile
       SET mother_name = ?, gestational_weeks = ?, gestational_days = ?, due_date = ?, updated_at = ?
       WHERE id = 1`,
    ).run(motherName, Math.round(gestationalWeeks), Math.round(gestationalDays), dueDate, now);

    const updated: PregnancyProfile = {
      id: 1,
      motherName,
      gestationalWeeks: Math.round(gestationalWeeks),
      gestationalDays: Math.round(gestationalDays),
      dueDate,
      updatedAt: now,
    };
    res.json(updated);
  } catch (err) {
    console.error('Failed to update profile:', err);
    res.status(500).json({ error: 'Unable to save pregnancy profile.' });
  }
});

const ULTRASOUND_EXTRACTION_PROMPT = `You are a careful medical document OCR and data extraction engine for obstetric ultrasound reports.
Extract ONLY biometric measurements and clinical details that are EXPLICITLY printed or written in this report.

STRICT MEDICAL SAFETY RULES:
1. NEVER invent, estimate, guess, or fabricate ANY measurement that is not explicitly present in the report.
2. If a field is not visible or not mentioned in the report, you MUST return null for that field.
3. Convert centimeters (cm) to millimeters (mm) for BPD, HC, AC, FL, and CRL/fetal length if the report prints them in cm (multiply by 10). Keep EFW (estimated fetal weight) in grams (convert kg to grams if printed in kg, e.g., 1.45 kg -> 1450; convert lb/oz to grams if printed in pounds/ounces).
4. Extract fetal heart rate / heartbeat (FHR / heart rate / cardiac activity bpm) into fhrBpm when explicitly present, else null.
5. Extract Crown-Rump Length (CRL) or explicitly stated fetal length into crlMm (in millimeters) when present, else null.
6. For gestational age (GA), prefer the report's composite ultrasound gestational age (or clinical GA printed in the report) split into whole weeks and days (0–6). If only weeks are shown, set days to 0. If no GA is present, return null for both.
7. For scanDate, extract the examination/study date in YYYY-MM-DD format if clearly stated, else null.
8. For placentalPosition and amnioticFluid (e.g., AFI cm, MVP/SDP cm, or reported description), transcribe only what is written in the report, else null.
9. In extractionNotes, briefly confirm which readings (such as weight, length, heart rate, or biometry) were found, or note if the text/document appears partial or illegible.`;

const ULTRASOUND_EXTRACTION_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    scanDate: { type: Type.STRING, nullable: true, description: 'YYYY-MM-DD scan date if present, else null' },
    gestationalAgeWeeks: { type: Type.INTEGER, nullable: true },
    gestationalAgeDays: { type: Type.INTEGER, nullable: true },
    bpdMm: { type: Type.NUMBER, nullable: true, description: 'Biparietal diameter in millimeters' },
    hcMm: { type: Type.NUMBER, nullable: true, description: 'Head circumference in millimeters' },
    acMm: { type: Type.NUMBER, nullable: true, description: 'Abdominal circumference in millimeters' },
    flMm: { type: Type.NUMBER, nullable: true, description: 'Femur length in millimeters' },
    crlMm: { type: Type.NUMBER, nullable: true, description: 'Crown-rump length or stated fetal length in millimeters if present' },
    efwGrams: { type: Type.NUMBER, nullable: true, description: 'Estimated fetal weight in grams if printed' },
    fhrBpm: { type: Type.INTEGER, nullable: true, description: 'Fetal heart rate in BPM if printed' },
    placentalPosition: { type: Type.STRING, nullable: true },
    amnioticFluid: { type: Type.STRING, nullable: true },
    rawNotes: { type: Type.STRING, nullable: true },
    extractionNotes: { type: Type.STRING },
  },
};

function parseExtractionResponseText(rawText: string): {
  measurements: BiometricMeasurements;
  extractionNotes: string;
} {
  let parsed: Record<string, unknown> = {};
  try {
    parsed = JSON.parse(rawText.trim() || '{}') as Record<string, unknown>;
  } catch {
    parsed = {};
  }

  const measurements = normalizeMeasurements({
    ...parsed,
    efwSource: parsed.efwGrams != null ? 'extracted' : null,
  });

  const extractionNotes =
    parseNullableString(parsed.extractionNotes, 400) ??
    'Please verify each extracted field against your original ultrasound report before saving.';

  return { measurements, extractionNotes };
}

// 3a. POST /api/reports/extract — Upload PDF/JPG/PNG and run Gemini OCR/vision extraction
app.post('/api/reports/extract', upload.single('file'), async (req, res) => {
  try {
    pruneStaleDrafts();

    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'Please upload a PDF, JPG, JPEG, or PNG ultrasound report.' });
      return;
    }

    const validated = detectValidatedMimeType(file.buffer, file.mimetype);
    if (!validated) {
      res.status(400).json({
        error:
          'Unsupported or invalid file format. Only authentic PDF, JPG, JPEG, and PNG documents are accepted.',
      });
      return;
    }

    // Save uploaded file to confined temporary draft folder until user confirms
    const draftToken = crypto.randomUUID();
    const storedFileName = `${draftToken}${validated.ext}`;
    const draftPath = resolveConfinedPath(DRAFTS_DIR, storedFileName);
    fs.writeFileSync(draftPath, file.buffer);

    saveDraftMeta(draftToken, {
      storedFileName,
      originalFileName: sanitizeDisplayFileName(file.originalname),
      mimeType: validated.mime,
      fileSizeBytes: file.size,
      createdAt: Date.now(),
    });

    // Call Gemini multimodal OCR/extraction on the server with low-latency thinking level
    const ai = getGeminiClient();
    const base64Data = file.buffer.toString('base64');

    const response = await withRetry(() =>
      ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: validated.mime,
                data: base64Data,
              },
            },
            {
              text: ULTRASOUND_EXTRACTION_PROMPT,
            },
          ],
        },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
          responseMimeType: 'application/json',
          responseSchema: ULTRASOUND_EXTRACTION_SCHEMA,
        },
      }),
    );

    const { measurements, extractionNotes } = parseExtractionResponseText(response.text ?? '{}');

    res.json({
      draftToken,
      originalFileName: sanitizeDisplayFileName(file.originalname),
      mimeType: validated.mime,
      fileSizeBytes: file.size,
      measurements,
      extractionNotes,
    });
  } catch (err) {
    console.error('Ultrasound extraction failed:', err);
    const formatted = formatGeminiError(
      err,
      'Unable to analyze the uploaded ultrasound report. Please try again.',
    );
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 3b. POST /api/reports/extract-text — Analyze copy-pasted ultrasound report text with Gemini
app.post('/api/reports/extract-text', async (req, res) => {
  try {
    pruneStaleDrafts();

    const body = req.body as { reportText?: unknown; reportTitle?: unknown };
    const reportText = typeof body.reportText === 'string' ? body.reportText.trim() : '';

    if (reportText.length < 10) {
      res.status(400).json({
        error: 'Please paste your ultrasound report text (at least a few lines or measurements) before analyzing.',
      });
      return;
    }

    if (Buffer.byteLength(reportText, 'utf8') > 100 * 1024) {
      res.status(413).json({
        error: 'Pasted report text is too large. Please keep pasted reports under 100 KB.',
      });
      return;
    }

    const customTitle = parseNullableString(body.reportTitle, 100);
    const displayFileName = sanitizeDisplayFileName(
      customTitle ? `${customTitle}.txt` : 'Pasted Ultrasound Report.txt',
    );
    const textBuffer = Buffer.from(reportText, 'utf8');

    const draftToken = crypto.randomUUID();
    const storedFileName = `${draftToken}.txt`;
    const draftPath = resolveConfinedPath(DRAFTS_DIR, storedFileName);
    fs.writeFileSync(draftPath, textBuffer);

    saveDraftMeta(draftToken, {
      storedFileName,
      originalFileName: displayFileName,
      mimeType: 'text/plain',
      fileSizeBytes: textBuffer.length,
      createdAt: Date.now(),
    });

    const ai = getGeminiClient();
    const response = await withRetry(() =>
      ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: `${ULTRASOUND_EXTRACTION_PROMPT}

Here is the copy-pasted obstetric ultrasound report text to analyze:
"""
${reportText}
"""`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
          responseMimeType: 'application/json',
          responseSchema: ULTRASOUND_EXTRACTION_SCHEMA,
        },
      }),
    );

    const { measurements, extractionNotes } = parseExtractionResponseText(response.text ?? '{}');

    res.json({
      draftToken,
      originalFileName: displayFileName,
      mimeType: 'text/plain',
      fileSizeBytes: textBuffer.length,
      measurements,
      extractionNotes,
    });
  } catch (err) {
    console.error('Pasted ultrasound text extraction failed:', err);
    const formatted = formatGeminiError(
      err,
      'Unable to analyze the pasted ultrasound report. Please try again.',
    );
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 4. DELETE /api/reports/draft/:token — Discard an unconfirmed temporary file
app.delete('/api/reports/draft/:token', (req, res) => {
  removeDraftMeta(req.params.token, true);
  res.json({ discarded: true });
});

// Helper: Generate friendly, non-diagnostic AI explanation from verified facts
async function generateReportExplanation(
  measurements: BiometricMeasurements,
): Promise<ReportAIExplanation> {
  const ai = getGeminiClient();

  const factSheet = {
    scanDate: measurements.scanDate ?? 'Not available in report',
    gestationalAge:
      measurements.gestationalAgeWeeks !== null
        ? `${measurements.gestationalAgeWeeks} weeks, ${measurements.gestationalAgeDays ?? 0} days`
        : 'Not available in report',
    bpdMm: measurements.bpdMm !== null ? `${measurements.bpdMm} mm` : 'Not available in report',
    hcMm: measurements.hcMm !== null ? `${measurements.hcMm} mm` : 'Not available in report',
    acMm: measurements.acMm !== null ? `${measurements.acMm} mm` : 'Not available in report',
    flMm: measurements.flMm !== null ? `${measurements.flMm} mm` : 'Not available in report',
    crlMm: measurements.crlMm !== null ? `${measurements.crlMm} mm` : 'Not available in report',
    efwGrams:
      measurements.efwGrams !== null
        ? `${measurements.efwGrams} g (${(measurements.efwGrams / 1000).toFixed(2)} kg)${
            measurements.efwSource === 'calculated_hadlock'
              ? ' [Calculated via Hadlock formula, ±10–15% clinical uncertainty]'
              : ' [Extracted from report, ±10–15% ultrasound estimation margin]'
          }`
        : 'Not available in report',
    fhrBpm: measurements.fhrBpm !== null ? `${measurements.fhrBpm} BPM` : 'Not available in report',
    placentalPosition: measurements.placentalPosition ?? 'Not available in report',
    amnioticFluid: measurements.amnioticFluid ?? 'Not available in report',
  };

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: 'gemini-3.1-flash-lite',
      contents: `Create a warm, clear, easy-to-understand educational explanation for an expecting parent reviewing these verified ultrasound report measurements:
${JSON.stringify(factSheet, null, 2)}

CRITICAL MEDICAL SAFETY RULES:
1. NEVER diagnose any medical condition and NEVER claim that the baby is "healthy", "normal", "unhealthy", or "abnormal" based on AI analysis.
2. NEVER invent measurements that say "Not available in report". If a measurement is missing, acknowledge that it was not included in the report and explain generally what that term means when clinicians measure it.
3. Explicitly note that ultrasound fetal weight estimates have an inherent ±10–15% clinical margin of uncertainty.
4. Keep language reassuring, plain, respectful, and informative.
5. Always recommend discussing these measurements and clinical context directly with their OB-GYN, midwife, or maternal-fetal medicine specialist.`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
        responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: {
            type: Type.STRING,
            description: '2-3 sentence friendly plain-language overview of what is included in the report without diagnosing.',
          },
          gestationalAgeContext: {
            type: Type.STRING,
            description: 'Simple explanation of the gestational age reported (or what gestational age means if absent).',
          },
          weightContext: {
            type: Type.STRING,
            description: 'Simple explanation of the estimated fetal weight and ±10–15% estimation uncertainty.',
          },
          growthInformation: {
            type: Type.STRING,
            description: 'Clear explanation of how clinicians track these biometric measurements over time.',
          },
          measurementsExplained: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                term: { type: Type.STRING },
                valueDisplay: { type: Type.STRING },
                meaning: { type: Type.STRING },
              },
              required: ['term', 'valueDisplay', 'meaning'],
            },
          },
          terminology: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                term: { type: Type.STRING },
                explanation: { type: Type.STRING },
              },
              required: ['term', 'explanation'],
            },
          },
          doctorDiscussionNote: {
            type: Type.STRING,
            description: 'Supportive recommendation and 2-3 helpful questions the parent can ask their doctor or midwife.',
          },
        },
        required: [
          'summary',
          'gestationalAgeContext',
          'weightContext',
          'growthInformation',
          'measurementsExplained',
          'terminology',
          'doctorDiscussionNote',
        ],
      },
    },
  }),
  );

  const parsed = JSON.parse((response.text ?? '{}').trim()) as Omit<
    ReportAIExplanation,
    'generatedAt'
  >;

  return {
    summary: parsed.summary || 'Your confirmed measurements have been recorded for review with your care team.',
    gestationalAgeContext: parsed.gestationalAgeContext || 'Gestational age indicates how many weeks and days along the pregnancy is estimated to be.',
    weightContext: parsed.weightContext || 'Estimated fetal weight is derived from ultrasound biometry and typically carries a ±10–15% clinical margin of uncertainty.',
    growthInformation: parsed.growthInformation || 'Healthcare providers review head, abdominal, and femur measurements together over multiple scans to observe growth patterns.',
    measurementsExplained: Array.isArray(parsed.measurementsExplained) ? parsed.measurementsExplained : [],
    terminology: Array.isArray(parsed.terminology) ? parsed.terminology : [],
    doctorDiscussionNote:
      parsed.doctorDiscussionNote ||
      'Please share and review this ultrasound report with your qualified obstetrician or midwife, who can interpret these readings alongside your full medical history.',
    generatedAt: new Date().toISOString(),
  };
}

// 5. POST /api/reports — Confirm verified measurements, move file into permanent private storage, generate AI explanation, and save to SQLite
app.post('/api/reports', async (req, res) => {
  try {
    const body = req.body as {
      draftToken?: string;
      reportName?: string;
      measurements?: Record<string, unknown>;
      syncProfileGa?: boolean;
    };

    if (!body.draftToken || typeof body.draftToken !== 'string') {
      res.status(400).json({ error: 'Missing upload confirmation token. Please upload your report again.' });
      return;
    }

    const draft = getDraftMeta(body.draftToken);
    if (!draft) {
      res.status(404).json({
        error: 'Upload session expired or not found. Please upload or paste your ultrasound report again.',
      });
      return;
    }

    const measurements = normalizeMeasurements(body.measurements ?? {});
    const reportId = crypto.randomUUID();
    const ext = path.extname(draft.storedFileName);
    const permanentFileName = `${reportId}${ext}`;

    const srcPath = resolveConfinedPath(DRAFTS_DIR, draft.storedFileName);
    const destPath = resolveConfinedPath(UPLOADS_DIR, permanentFileName);
    fs.renameSync(srcPath, destPath);
    removeDraftMeta(body.draftToken, false);

    const reportName =
      parseNullableString(body.reportName, 120) ??
      draft.originalFileName.replace(/\.[^.]+$/, '') ??
      'Ultrasound Scan Report';

    let aiExplanation: ReportAIExplanation | null = null;
    try {
      aiExplanation = await generateReportExplanation(measurements);
    } catch (aiErr) {
      console.error('AI explanation generation warning:', aiErr);
      // Do not fail saving confirmed user report if explanation call hits a transient error
      aiExplanation = null;
    }

    const uploadDate = new Date().toISOString();

    db.prepare(
      `INSERT INTO ultrasound_reports (
        id, report_name, original_file_name, stored_file_name, mime_type,
        file_size_bytes, upload_date, measurements_json, ai_explanation_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      reportId,
      reportName,
      draft.originalFileName,
      permanentFileName,
      draft.mimeType,
      draft.fileSizeBytes,
      uploadDate,
      JSON.stringify(measurements),
      aiExplanation ? JSON.stringify(aiExplanation) : null,
    );

    // Optionally sync dashboard gestational week/day if user opted in and GA is present
    if (body.syncProfileGa && measurements.gestationalAgeWeeks !== null) {
      const weeks = Math.max(4, Math.min(42, measurements.gestationalAgeWeeks));
      const days = Math.max(0, Math.min(6, measurements.gestationalAgeDays ?? 0));
      const newDueDate = computeDefaultDueDate(weeks, days);
      db.prepare(
        `UPDATE pregnancy_profile
         SET gestational_weeks = ?, gestational_days = ?, due_date = ?, updated_at = ?
         WHERE id = 1`,
      ).run(weeks, days, newDueDate, uploadDate);
    }

    const savedReport: UltrasoundReport = {
      id: reportId,
      reportName,
      originalFileName: draft.originalFileName,
      mimeType: draft.mimeType,
      fileSizeBytes: draft.fileSizeBytes,
      uploadDate,
      measurements,
      aiExplanation,
      fileUrl: `/api/reports/${reportId}/file`,
    };

    res.status(201).json(savedReport);
  } catch (err) {
    console.error('Failed to save report:', err);
    res.status(500).json({ error: 'Failed to save confirmed ultrasound report.' });
  }
});

// 6. POST /api/reports/:id/explain — Regenerate or generate AI explanation for a saved report
app.post('/api/reports/:id/explain', async (req, res) => {
  try {
    const id = req.params.id;
    const row = db
      .prepare('SELECT id, measurements_json FROM ultrasound_reports WHERE id = ?')
      .get(id) as { id: string; measurements_json: string } | undefined;

    if (!row) {
      res.status(404).json({ error: 'Report not found.' });
      return;
    }

    const measurements = JSON.parse(row.measurements_json) as BiometricMeasurements;
    const explanation = await generateReportExplanation(measurements);

    db.prepare('UPDATE ultrasound_reports SET ai_explanation_json = ? WHERE id = ?').run(
      JSON.stringify(explanation),
      id,
    );

    res.json(explanation);
  } catch (err) {
    console.error('Failed to generate explanation:', err);
    const formatted = formatGeminiError(
      err,
      'Unable to generate plain-language explanation. Please try again.',
    );
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 7. GET /api/reports — List all saved ultrasound reports
app.get('/api/reports', (_req, res) => {
  try {
    const rows = db
      .prepare(
        `SELECT id, report_name, original_file_name, mime_type, file_size_bytes,
                upload_date, measurements_json, ai_explanation_json
         FROM ultrasound_reports
         ORDER BY upload_date DESC`,
      )
      .all() as Array<{
      id: string;
      report_name: string;
      original_file_name: string;
      mime_type: 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp' | 'text/plain';
      file_size_bytes: number;
      upload_date: string;
      measurements_json: string;
      ai_explanation_json: string | null;
    }>;

    const reports: UltrasoundReport[] = rows.map((row) => ({
      id: row.id,
      reportName: row.report_name,
      originalFileName: row.original_file_name,
      mimeType: row.mime_type,
      fileSizeBytes: row.file_size_bytes,
      uploadDate: row.upload_date,
      measurements: JSON.parse(row.measurements_json) as BiometricMeasurements,
      aiExplanation: row.ai_explanation_json
        ? (JSON.parse(row.ai_explanation_json) as ReportAIExplanation)
        : null,
      fileUrl: `/api/reports/${row.id}/file`,
    }));

    res.json(reports);
  } catch (err) {
    console.error('Failed to list reports:', err);
    res.status(500).json({ error: 'Unable to retrieve saved reports.' });
  }
});

// 8. GET /api/reports/:id/file — Securely stream original uploaded PDF/image
app.get('/api/reports/:id/file', (req, res) => {
  try {
    const id = req.params.id;
    const row = db
      .prepare(
        'SELECT stored_file_name, original_file_name, mime_type FROM ultrasound_reports WHERE id = ?',
      )
      .get(id) as
      | { stored_file_name: string; original_file_name: string; mime_type: string }
      | undefined;

    if (!row) {
      res.status(404).json({ error: 'Report file not found.' });
      return;
    }

    const filePath = resolveConfinedPath(UPLOADS_DIR, row.stored_file_name);
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ error: 'Stored file is no longer available.' });
      return;
    }

    const safeFileName = sanitizeDisplayFileName(row.original_file_name);
    res.setHeader('Content-Type', row.mime_type);
    res.setHeader('Content-Disposition', `inline; filename="${safeFileName}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(filePath);
  } catch (err) {
    console.error('Failed to serve report file:', err);
    res.status(500).json({ error: 'Unable to open stored ultrasound report.' });
  }
});

// 9. DELETE /api/reports/:id — Permanently erase report database entry and original file
app.delete('/api/reports/:id', (req, res) => {
  try {
    const id = req.params.id;
    const row = db
      .prepare('SELECT stored_file_name FROM ultrasound_reports WHERE id = ?')
      .get(id) as { stored_file_name: string } | undefined;

    if (!row) {
      res.status(404).json({ error: 'Report not found.' });
      return;
    }

    db.prepare('DELETE FROM ultrasound_reports WHERE id = ?').run(id);

    try {
      const filePath = resolveConfinedPath(UPLOADS_DIR, row.stored_file_name);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    } catch (unlinkErr) {
      console.error('Warning removing report file from disk:', unlinkErr);
    }

    res.json({ deleted: true, id });
  } catch (err) {
    console.error('Failed to delete report:', err);
    res.status(500).json({ error: 'Unable to delete report.' });
  }
});

// Multer error handler
app.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    next: express.NextFunction,
  ) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({ error: 'File exceeds the 15 MB upload limit.' });
        return;
      }
      res.status(400).json({ error: err.message });
      return;
    }
    next(err);
  },
);

async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Lumina Maternal server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
