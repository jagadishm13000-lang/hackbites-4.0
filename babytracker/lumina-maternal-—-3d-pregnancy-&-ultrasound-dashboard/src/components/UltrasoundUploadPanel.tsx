import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  AlertCircle,
  Calculator,
  CheckCircle2,
  ClipboardPaste,
  FileUp,
  HeartPulse,
  Loader2,
  Replace,
  Ruler,
  Scale,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  BiometricMeasurements,
  ExtractionDraftResponse,
  UltrasoundReport,
} from '../types/pregnancy';
import { calculateHadlockEFW, getEstimatedLengthForWeek } from '../lib/clinical';
import ReportDocumentPreview from './ReportDocumentPreview';

interface UltrasoundUploadPanelProps {
  onReportSaved: (report: UltrasoundReport, syncedGa: boolean) => void;
}

type UploadStage = 'idle' | 'extracting' | 'review' | 'saving';
type InputMode = 'file' | 'paste';

const ACCEPTED_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/pjpeg',
  'image/png',
  'image/webp',
];
const ACCEPTED_EXTENSIONS = /\.(pdf|jpe?g|png|webp)$/i;
const MAX_SIZE_BYTES = 15 * 1024 * 1024;

async function safeParseJsonResponse<T = Record<string, unknown>>(
  response: Response,
  fallbackError: string,
): Promise<T> {
  const text = await response.text();
  let data: Record<string, unknown> | null = null;
  if (text.trim()) {
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch {
      data = null;
    }
  }
  if (!response.ok) {
    const serverMsg =
      data && typeof data.error === 'string' && data.error.trim()
        ? data.error.trim()
        : null;
    if (serverMsg) throw new Error(serverMsg);
    if (response.status === 413) {
      throw new Error('This file is too large. Please upload a report under 15 MB.');
    }
    if (response.status === 502 || response.status === 504) {
      throw new Error('The analysis service timed out. Please try again.');
    }
    throw new Error(fallbackError);
  }
  if (!data) {
    throw new Error(fallbackError);
  }
  return data as T;
}

interface EditableFormState {
  reportName: string;
  scanDate: string;
  gestationalAgeWeeks: string;
  gestationalAgeDays: string;
  bpdMm: string;
  hcMm: string;
  acMm: string;
  flMm: string;
  crlMm: string;
  efwGrams: string;
  efwSource: 'extracted' | 'calculated_hadlock' | null;
  fhrBpm: string;
  placentalPosition: string;
  amnioticFluid: string;
  rawNotes: string;
  syncProfileGa: boolean;
}

function toEditableForm(
  originalFileName: string,
  m: BiometricMeasurements,
): EditableFormState {
  return {
    reportName: originalFileName.replace(/\.[^.]+$/, '') || 'Ultrasound Report',
    scanDate: m.scanDate ?? '',
    gestationalAgeWeeks: m.gestationalAgeWeeks !== null ? String(m.gestationalAgeWeeks) : '',
    gestationalAgeDays: m.gestationalAgeDays !== null ? String(m.gestationalAgeDays) : '',
    bpdMm: m.bpdMm !== null ? String(m.bpdMm) : '',
    hcMm: m.hcMm !== null ? String(m.hcMm) : '',
    acMm: m.acMm !== null ? String(m.acMm) : '',
    flMm: m.flMm !== null ? String(m.flMm) : '',
    crlMm: m.crlMm !== null ? String(m.crlMm) : '',
    efwGrams: m.efwGrams !== null ? String(m.efwGrams) : '',
    efwSource: m.efwSource,
    fhrBpm: m.fhrBpm !== null ? String(m.fhrBpm) : '',
    placentalPosition: m.placentalPosition ?? '',
    amnioticFluid: m.amnioticFluid ?? '',
    rawNotes: m.rawNotes ?? '',
    syncProfileGa: m.gestationalAgeWeeks !== null,
  };
}

function parseOptionalNumber(val: string): number | null {
  const trimmed = val.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

export default function UltrasoundUploadPanel({
  onReportSaved,
}: UltrasoundUploadPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [inputMode, setInputMode] = useState<InputMode>('file');
  const [isDragging, setIsDragging] = useState(false);
  const [stage, setStage] = useState<UploadStage>('idle');
  const [progress, setProgress] = useState<number>(0);
  const [progressLabel, setProgressLabel] = useState<string>('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [pastedText, setPastedText] = useState<string>('');
  const [pastedTitle, setPastedTitle] = useState<string>('');
  const [analyzedPastedText, setAnalyzedPastedText] = useState<string | null>(null);
  const [draft, setDraft] = useState<ExtractionDraftResponse | null>(null);
  const [form, setForm] = useState<EditableFormState | null>(null);
  const [error, setError] = useState<string | null>(null);

  const discardDraftOnServer = async (token: string | undefined) => {
    if (!token) return;
    try {
      await fetch(`/api/reports/draft/${encodeURIComponent(token)}`, { method: 'DELETE' });
    } catch {
      // non-blocking cleanup
    }
  };

  const resetUpload = async () => {
    if (draft?.draftToken) {
      await discardDraftOnServer(draft.draftToken);
    }
    setSelectedFile(null);
    setAnalyzedPastedText(null);
    setDraft(null);
    setForm(null);
    setError(null);
    setStage('idle');
    setProgress(0);
    setProgressLabel('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const processFile = async (file: File) => {
    setError(null);

    const hasValidMime = file.type ? ACCEPTED_MIME_TYPES.includes(file.type.toLowerCase()) : false;
    const hasValidExt = ACCEPTED_EXTENSIONS.test(file.name);
    if (!hasValidMime && !hasValidExt) {
      setError('Unsupported file type. Please upload a PDF, JPG, JPEG, PNG, or WebP ultrasound report.');
      return;
    }
    if (file.size > MAX_SIZE_BYTES) {
      setError('This file exceeds the 15 MB limit. Please upload a smaller report file.');
      return;
    }

    if (draft?.draftToken) {
      await discardDraftOnServer(draft.draftToken);
    }

    setSelectedFile(file);
    setAnalyzedPastedText(null);
    setStage('extracting');
    setProgress(18);
    setProgressLabel('Uploading ultrasound document securely…');

    // Realistic staged progress indicators during multimodal OCR extraction
    const timer1 = window.setTimeout(() => {
      setProgress(48);
      setProgressLabel('Reading document layout and ultrasound biometric tables…');
    }, 650);
    const timer2 = window.setTimeout(() => {
      setProgress(76);
      setProgressLabel('Extracting weight, length, heart rate, GA, and biometry…');
    }, 1700);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/reports/extract', {
        method: 'POST',
        body: formData,
      });

      window.clearTimeout(timer1);
      window.clearTimeout(timer2);

      const extracted = await safeParseJsonResponse<ExtractionDraftResponse>(
        response,
        'Unable to extract measurements from this file. Please try again.',
      );

      setProgress(100);
      setProgressLabel('Extraction complete — ready for your verification.');

      setDraft(extracted);
      setForm(toEditableForm(extracted.originalFileName, extracted.measurements));
      setStage('review');
    } catch (err) {
      window.clearTimeout(timer1);
      window.clearTimeout(timer2);
      setError(err instanceof Error ? err.message : 'Unable to process ultrasound report.');
      setStage('idle');
      setProgress(0);
    }
  };

  const processPastedText = async () => {
    const trimmed = pastedText.trim();
    setError(null);

    if (trimmed.length < 10) {
      setError('Please paste your ultrasound report text (at least a few lines or measurements) before analyzing.');
      return;
    }

    if (draft?.draftToken) {
      await discardDraftOnServer(draft.draftToken);
    }

    setSelectedFile(null);
    setAnalyzedPastedText(trimmed);
    setStage('extracting');
    setProgress(24);
    setProgressLabel('Sending pasted report text securely for analysis…');

    const timer1 = window.setTimeout(() => {
      setProgress(62);
      setProgressLabel('Checking for estimated weight, length, fetal heart rate, and biometry…');
    }, 600);

    try {
      const response = await fetch('/api/reports/extract-text', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reportText: trimmed,
          reportTitle: pastedTitle.trim() || undefined,
        }),
      });

      window.clearTimeout(timer1);

      const extracted = await safeParseJsonResponse<ExtractionDraftResponse>(
        response,
        'Unable to extract measurements from the pasted report. Please try again.',
      );

      setProgress(100);
      setProgressLabel('Analysis complete — review extracted weight, length, and heartbeat below.');

      setDraft(extracted);
      setForm(toEditableForm(extracted.originalFileName, extracted.measurements));
      setStage('review');
    } catch (err) {
      window.clearTimeout(timer1);
      setError(err instanceof Error ? err.message : 'Unable to analyze pasted ultrasound report.');
      setStage('idle');
      setProgress(0);
    }
  };

  const handleFileInput = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void processFile(file);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  };

  const updateField = <K extends keyof EditableFormState>(
    key: K,
    value: EditableFormState[K],
  ) => {
    setForm((prev) => {
      if (!prev) return prev;
      const next = { ...prev, [key]: value };
      if (key === 'efwGrams') {
        next.efwSource = String(value).trim() ? 'extracted' : null;
      }
      return next;
    });
  };

  const hadlockSuggestion = form
    ? calculateHadlockEFW({
        bpdMm: parseOptionalNumber(form.bpdMm),
        hcMm: parseOptionalNumber(form.hcMm),
        acMm: parseOptionalNumber(form.acMm),
        flMm: parseOptionalNumber(form.flMm),
      })
    : null;

  const applyHadlockWeight = () => {
    if (!hadlockSuggestion) return;
    setForm((prev) =>
      prev
        ? {
            ...prev,
            efwGrams: String(hadlockSuggestion.grams),
            efwSource: 'calculated_hadlock',
          }
        : prev,
    );
  };

  const handleConfirmSave = async () => {
    if (!draft || !form) return;
    setStage('saving');
    setError(null);

    try {
      const measurements: BiometricMeasurements = {
        scanDate: form.scanDate.trim() || null,
        gestationalAgeWeeks: parseOptionalNumber(form.gestationalAgeWeeks),
        gestationalAgeDays: parseOptionalNumber(form.gestationalAgeDays),
        bpdMm: parseOptionalNumber(form.bpdMm),
        hcMm: parseOptionalNumber(form.hcMm),
        acMm: parseOptionalNumber(form.acMm),
        flMm: parseOptionalNumber(form.flMm),
        crlMm: parseOptionalNumber(form.crlMm),
        efwGrams: parseOptionalNumber(form.efwGrams),
        efwSource: parseOptionalNumber(form.efwGrams) !== null ? form.efwSource ?? 'extracted' : null,
        fhrBpm: parseOptionalNumber(form.fhrBpm),
        placentalPosition: form.placentalPosition.trim() || null,
        amnioticFluid: form.amnioticFluid.trim() || null,
        rawNotes: form.rawNotes.trim() || null,
      };

      const resp = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          draftToken: draft.draftToken,
          reportName: form.reportName.trim() || draft.originalFileName,
          measurements,
          syncProfileGa: form.syncProfileGa && measurements.gestationalAgeWeeks !== null,
        }),
      });

      const savedReport = await safeParseJsonResponse<UltrasoundReport>(
        resp,
        'Failed to save confirmed ultrasound report. Please try again.',
      );
      const didSync = form.syncProfileGa && measurements.gestationalAgeWeeks !== null;

      // Clear local draft state
      setSelectedFile(null);
      setAnalyzedPastedText(null);
      setPastedText('');
      setPastedTitle('');
      setDraft(null);
      setForm(null);
      setStage('idle');
      setProgress(0);
      if (fileInputRef.current) fileInputRef.current.value = '';

      onReportSaved(savedReport, didSync);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save ultrasound report.');
      setStage('review');
    }
  };

  const reviewEfwGrams = form ? parseOptionalNumber(form.efwGrams) : null;
  const reviewCrlMm = form ? parseOptionalNumber(form.crlMm) : null;
  const reviewFhrBpm = form ? parseOptionalNumber(form.fhrBpm) : null;
  const reviewGaWeeks = form ? parseOptionalNumber(form.gestationalAgeWeeks) : null;
  const reviewLengthRef =
    reviewGaWeeks !== null ? getEstimatedLengthForWeek(Math.round(reviewGaWeeks)) : null;

  return (
    <div className="glass-surface rounded-[28px] p-6 sm:p-7 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#E8476E]">
            AI-Assisted Ultrasound Analysis
          </p>
          <h2 className="text-xl sm:text-2xl font-display font-medium text-[#221A20] mt-0.5">
            Upload Ultrasound Report
          </h2>
          <p className="text-sm text-[#6E5D67] mt-1 max-w-2xl">
            Upload a PDF or image, or copy-paste your ultrasound report text. We analyze it and show estimated weight, length, and heartbeat whenever present in your report.
          </p>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
          onChange={handleFileInput}
          className="hidden"
          aria-label="Browse ultrasound report file"
        />

        {stage === 'idle' && (
          <div
            role="tablist"
            aria-label="Report input method"
            className="inline-flex items-center p-1 rounded-2xl bg-white/75 border border-white shadow-xs shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={inputMode === 'file'}
              onClick={() => {
                setInputMode('file');
                setError(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                inputMode === 'file'
                  ? 'bg-[#F04E75] text-white shadow-xs'
                  : 'text-[#5A4A53] hover:text-[#221A20]'
              }`}
            >
              <FileUp className="w-3.5 h-3.5" />
              Upload File
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={inputMode === 'paste'}
              onClick={() => {
                setInputMode('paste');
                setError(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                inputMode === 'paste'
                  ? 'bg-[#F04E75] text-white shadow-xs'
                  : 'text-[#5A4A53] hover:text-[#221A20]'
              }`}
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              Copy-Paste Report
            </button>
          </div>
        )}

        {stage === 'review' && (
          <div className="flex items-center gap-2">
            {draft?.mimeType !== 'text/plain' && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-white bg-white/85 text-xs font-medium text-[#4A3B44] hover:bg-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Replace className="w-3.5 h-3.5" />
                Replace File
              </button>
            )}
            <button
              type="button"
              onClick={() => void resetUpload()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#F7C6D4] bg-[#FFF0F4] text-xs font-medium text-[#E8476E] hover:bg-[#FFE3EC] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Start Over
            </button>
          </div>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-2xl bg-[#FFF0F4] border border-[#F7C6D4] px-4 py-3.5 flex items-start gap-3 text-sm text-[#B3284B]"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Stage 1A: Drag & Drop File Upload Zone */}
      {stage === 'idle' && inputMode === 'file' && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`rounded-3xl border-2 border-dashed p-8 sm:p-10 text-center transition-colors ${
            isDragging
              ? 'border-[#F04E75] bg-[#FFF0F5]'
              : 'border-[#ECCCD8] bg-white/55 hover:border-[#E59FB7]'
          }`}
        >
          <div className="w-12 h-12 rounded-full bg-white text-[#F04E75] flex items-center justify-center mx-auto shadow-xs">
            <FileUp className="w-5 h-5" />
          </div>
          <h3 className="text-lg font-display font-medium text-[#221A20] mt-3.5">
            Drag and drop your ultrasound report here
          </h3>
          <p className="text-sm text-[#6E5D67] mt-1 max-w-md mx-auto">
            Supports PDF, JPG, JPEG, and PNG up to 15 MB. Missing fields are never invented and remain marked as unavailable.
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-6 py-2.5 rounded-full bg-[#F04E75] hover:bg-[#DD3E65] text-white text-sm font-medium shadow-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Browse Files
            </button>
            <button
              type="button"
              onClick={() => {
                setInputMode('paste');
                setError(null);
              }}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-white hover:bg-[#FFF5F8] border border-[#ECCCD8] text-[#4A3B44] text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ClipboardPaste className="w-4 h-4 text-[#F04E75]" />
              Or Paste Report Text
            </button>
          </div>

          <p className="text-xs text-[#88747F] mt-4 flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#F04E75]" />
            Private server-side extraction · Delete any saved report anytime
          </p>
        </div>
      )}

      {/* Stage 1B: Copy-Paste Report Text Zone */}
      {stage === 'idle' && inputMode === 'paste' && (
        <div className="rounded-3xl border border-[#ECD8E2] bg-white/75 p-5 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-7">
              <label
                htmlFor="pasted-report-title"
                className="block text-xs font-semibold text-[#3C2F37] mb-1.5"
              >
                Report Title (optional)
              </label>
              <input
                id="pasted-report-title"
                type="text"
                value={pastedTitle}
                onChange={(e) => setPastedTitle(e.target.value)}
                placeholder="e.g., 20-Week Anatomy Ultrasound"
                className="w-full rounded-2xl border border-[#E5D4DF] bg-white px-4 py-2.5 text-sm text-[#221A20] focus:outline-none focus:border-[#F04E75]"
              />
            </div>
            <div className="sm:col-span-5 flex sm:justify-end">
              {pastedText.trim().length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setPastedText('');
                    setError(null);
                  }}
                  className="text-xs font-medium text-[#7A6973] hover:text-[#E8476E] transition-colors cursor-pointer py-2"
                >
                  Clear pasted text
                </button>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="pasted-report-text"
              className="block text-xs font-semibold text-[#3C2F37] mb-1.5"
            >
              Paste Your Ultrasound Report
            </label>
            <textarea
              id="pasted-report-text"
              rows={7}
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              placeholder={`Paste the text from your clinic portal, email, or ultrasound summary here...\n\nExample:\nGestational Age: 24w 3d\nEFW: 685 g\nFetal Heart Rate (FHR): 148 bpm\nBPD: 60.2 mm, HC: 221 mm, AC: 196 mm, FL: 44.1 mm\nPlacenta: Anterior, Amniotic Fluid: Normal (AFI 13.4 cm)`}
              className="w-full rounded-2xl border border-[#E5D4DF] bg-white p-4 text-sm text-[#221A20] leading-relaxed placeholder:text-[#9E8E97] focus:outline-none focus:border-[#F04E75] resize-y"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-xs text-[#88747F] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#F04E75] shrink-0" />
              Extracts only readings present in your text — missing values are never guessed.
            </p>
            <button
              type="button"
              onClick={() => void processPastedText()}
              disabled={pastedText.trim().length < 10}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#F04E75] hover:bg-[#DD3E65] disabled:opacity-45 text-white text-sm font-medium shadow-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-4 h-4" />
              Analyze Pasted Report
            </button>
          </div>
        </div>
      )}

      {/* Stage 2: Realistic Extraction Progress */}
      {stage === 'extracting' && (
        <div className="rounded-2xl border border-[#EAE0E7] bg-[#FCF8FA] p-8 sm:p-10 space-y-5">
          <div className="flex items-center gap-3">
            <Loader2 className="w-5 h-5 text-[#F04E75] animate-spin shrink-0" />
            <div>
              <p className="text-sm font-semibold text-[#261E2D]">
                Analyzing {selectedFile?.name ?? (pastedTitle.trim() || 'Pasted Ultrasound Report')}
              </p>
              <p className="text-xs text-[#6B5D73] mt-0.5">{progressLabel}</p>
            </div>
          </div>

          <div className="w-full h-2.5 rounded-full bg-[#EFE2EA] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#C86688] to-[#F04E75] transition-all duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-xs text-[#7D6F86] tabular-nums">
            <span>Extracting only explicitly stated weight, length, heartbeat &amp; biometry</span>
            <span>{progress}%</span>
          </div>
        </div>
      )}

      {/* Stage 3: Key Findings Highlight + Side-by-Side Original Report Preview + Editable Verification Form */}
      {(stage === 'review' || stage === 'saving') && (selectedFile || analyzedPastedText) && draft && form && (
        <div className="space-y-5">
          {/* Immediate Key Findings from Uploaded / Pasted Report: Weight, Length, Heartbeat */}
          <div className="rounded-3xl bg-white/85 border border-white p-5 space-y-3.5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-[#E8476E]">Report Analysis Summary</p>
                <h3 className="text-base font-display font-medium text-[#221A20]">
                  Key Baby Readings Found in Your Report
                </h3>
              </div>
              {reviewGaWeeks !== null && (
                <span className="text-xs font-semibold text-[#5A4A53] bg-[#FDF1F5] border border-[#F6D5E1] px-3 py-1 rounded-full tabular-nums">
                  Report GA: {reviewGaWeeks}w {parseOptionalNumber(form.gestationalAgeDays) ?? 0}d
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              {/* Highlight 1: Estimated Weight */}
              <div className="rounded-2xl bg-[#FFF7FA] border border-[#F5DCE6] p-4 flex flex-col justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-full bg-white text-[#F04E75] flex items-center justify-center shadow-xs shrink-0">
                    <Scale className="w-3.5 h-3.5" />
                  </span>
                  <span className="text-xs font-semibold text-[#4E3D47]">Estimated Weight</span>
                </div>
                {reviewEfwGrams !== null ? (
                  <div>
                    <p className="text-xl font-display font-semibold text-[#221A20] tabular-nums">
                      {Math.round(reviewEfwGrams).toLocaleString()}{' '}
                      <span className="text-xs font-medium text-[#6E5D67]">g</span>
                    </p>
                    <p className="text-[11px] text-[#7A6973] tabular-nums">
                      {(reviewEfwGrams / 1000).toFixed(2)} kg ·{' '}
                      {form.efwSource === 'calculated_hadlock' ? 'Hadlock calculated' : 'Found in report'}
                    </p>
                  </div>
                ) : (
                  <div>
                    <p className="text-sm font-medium text-[#8C7B85]">Not in report</p>
                    <p className="text-[11px] text-[#8C7B85]">
                      {hadlockSuggestion
                        ? `Can calculate (~${hadlockSuggestion.grams} g) below`
                        : 'Not mentioned in uploaded text'}
                    </p>
                  </div>
                )}
              </div>

              {/* Highlight 2: Estimated Length */}
              <div className="rounded-2xl bg-[#FAF7FF] border border-[#E9DDF7] p-4 flex flex-col justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-full bg-white text-[#8B68C4] flex items-center justify-center shadow-xs shrink-0">
                    <Ruler className="w-3.5 h-3.5" />
                  </span>
                  <span className="text-xs font-semibold text-[#4E3D47]">Estimated Length</span>
                </div>
                {reviewCrlMm !== null ? (
                  <div>
                    <p className="text-xl font-display font-semibold text-[#221A20] tabular-nums">
                      {(reviewCrlMm / 10).toFixed(1)}{' '}
                      <span className="text-xs font-medium text-[#6E5D67]">cm</span>
                    </p>
                    <p className="text-[11px] text-[#7A6973] tabular-nums">
                      {reviewCrlMm} mm · Found in report
                    </p>
                  </div>
                ) : (
                  <div>
                    <p className="text-sm font-medium text-[#8C7B85]">Not in report</p>
                    <p className="text-[11px] text-[#8C7B85]">
                      {reviewLengthRef
                        ? `Typical for Wk ${Math.round(reviewGaWeeks!)}: ~${reviewLengthRef.cm} cm`
                        : 'Length / CRL not stated in report'}
                    </p>
                  </div>
                )}
              </div>

              {/* Highlight 3: Heartbeat */}
              <div className="rounded-2xl bg-[#FFF6F7] border border-[#F6D7DF] p-4 flex flex-col justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-full bg-white text-[#F04E75] flex items-center justify-center shadow-xs shrink-0">
                    <HeartPulse className="w-3.5 h-3.5" />
                  </span>
                  <span className="text-xs font-semibold text-[#4E3D47]">Heartbeat (FHR)</span>
                </div>
                {reviewFhrBpm !== null ? (
                  <div>
                    <p className="text-xl font-display font-semibold text-[#221A20] tabular-nums">
                      {Math.round(reviewFhrBpm)}{' '}
                      <span className="text-xs font-medium text-[#6E5D67]">BPM</span>
                    </p>
                    <p className="text-[11px] text-[#7A6973]">Beats per minute · Found in report</p>
                  </div>
                ) : (
                  <div>
                    <p className="text-sm font-medium text-[#8C7B85]">Not in report</p>
                    <p className="text-[11px] text-[#8C7B85]">Heart rate not mentioned in report</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* Left: Original Document or Pasted Text Preview */}
            <div className="xl:col-span-5 space-y-3">
              <p className="text-xs font-semibold text-[#5A4C63]">
                {draft.mimeType === 'text/plain' ? 'Pasted Ultrasound Report Text' : 'Original Uploaded Document'}
              </p>
              <ReportDocumentPreview
                file={selectedFile}
                textContent={analyzedPastedText}
                mimeType={draft.mimeType}
                fileName={draft.originalFileName}
                maxHeightClass="max-h-[620px]"
              />
              {draft.extractionNotes && (
                <p className="text-xs text-[#6B5D73] leading-relaxed bg-[#FAF5F8] rounded-xl p-3 border border-[#EFE2EA]">
                  {draft.extractionNotes}
                </p>
              )}
            </div>

            {/* Right: Editable Confirmation Screen */}
            <div className="xl:col-span-7 rounded-2xl border border-[#EAE0E7] bg-white p-5 sm:p-6 space-y-5">
              <div className="border-b border-[#F1E6ED] pb-4">
                <div className="flex items-center gap-2 text-[#F04E75]">
                  <CheckCircle2 className="w-4 h-4" />
                  <span className="text-xs font-semibold">
                    Verify Extracted Measurements Before Saving
                  </span>
                </div>
                <p className="text-xs text-[#6B5D73] mt-1">
                  Compare each reading against your report on the left. Leave blank any field that is not in your report — it will be recorded as &ldquo;Not available in report&rdquo;.
                </p>
              </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#4E3F58] mb-1">
                  Report Label
                </label>
                <input
                  type="text"
                  value={form.reportName}
                  onChange={(e) => updateField('reportName', e.target.value)}
                  placeholder="e.g., 20-Week Anatomy Scan"
                  className="w-full rounded-xl border border-[#E2D4DE] px-3.5 py-2 text-sm text-[#261E2D] focus:outline-none focus:border-[#F04E75]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4E3F58] mb-1">
                  Scan Date
                </label>
                <input
                  type="date"
                  value={form.scanDate}
                  onChange={(e) => updateField('scanDate', e.target.value)}
                  className="w-full rounded-xl border border-[#E2D4DE] px-3.5 py-2 text-sm text-[#261E2D] tabular-nums focus:outline-none focus:border-[#F04E75]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-[#4E3F58] mb-1">
                    GA Weeks
                  </label>
                  <input
                    type="number"
                    min={4}
                    max={42}
                    value={form.gestationalAgeWeeks}
                    onChange={(e) => updateField('gestationalAgeWeeks', e.target.value)}
                    placeholder="Not in report"
                    className="w-full rounded-xl border border-[#E2D4DE] px-3 py-2 text-sm text-[#261E2D] tabular-nums focus:outline-none focus:border-[#F04E75]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4E3F58] mb-1">
                    GA Days (0–6)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={6}
                    value={form.gestationalAgeDays}
                    onChange={(e) => updateField('gestationalAgeDays', e.target.value)}
                    placeholder="0–6"
                    className="w-full rounded-xl border border-[#E2D4DE] px-3 py-2 text-sm text-[#261E2D] tabular-nums focus:outline-none focus:border-[#F04E75]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4E3F58] mb-1">
                  BPD — Biparietal Diameter (mm)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={form.bpdMm}
                  onChange={(e) => updateField('bpdMm', e.target.value)}
                  placeholder="Not available in report"
                  className="w-full rounded-xl border border-[#E2D4DE] px-3.5 py-2 text-sm text-[#261E2D] tabular-nums focus:outline-none focus:border-[#F04E75]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4E3F58] mb-1">
                  HC — Head Circumference (mm)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={form.hcMm}
                  onChange={(e) => updateField('hcMm', e.target.value)}
                  placeholder="Not available in report"
                  className="w-full rounded-xl border border-[#E2D4DE] px-3.5 py-2 text-sm text-[#261E2D] tabular-nums focus:outline-none focus:border-[#F04E75]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4E3F58] mb-1">
                  AC — Abdominal Circumference (mm)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={form.acMm}
                  onChange={(e) => updateField('acMm', e.target.value)}
                  placeholder="Not available in report"
                  className="w-full rounded-xl border border-[#E2D4DE] px-3.5 py-2 text-sm text-[#261E2D] tabular-nums focus:outline-none focus:border-[#F04E75]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4E3F58] mb-1">
                  FL — Femur Length (mm)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={form.flMm}
                  onChange={(e) => updateField('flMm', e.target.value)}
                  placeholder="Not available in report"
                  className="w-full rounded-xl border border-[#E2D4DE] px-3.5 py-2 text-sm text-[#261E2D] tabular-nums focus:outline-none focus:border-[#F04E75]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4E3F58] mb-1">
                  EFW — Estimated Fetal Weight (grams)
                </label>
                <input
                  type="number"
                  step="1"
                  value={form.efwGrams}
                  onChange={(e) => updateField('efwGrams', e.target.value)}
                  placeholder="Not available in report"
                  className="w-full rounded-xl border border-[#E2D4DE] px-3.5 py-2 text-sm text-[#261E2D] tabular-nums focus:outline-none focus:border-[#F04E75]"
                />
                {form.efwSource === 'calculated_hadlock' && (
                  <p className="text-[11px] text-[#7D669E] mt-1">
                    Calculated via Hadlock formula (±10–15% clinical uncertainty).
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4E3F58] mb-1">
                  CRL / Fetal Length (mm)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={form.crlMm}
                  onChange={(e) => updateField('crlMm', e.target.value)}
                  placeholder="Not available in report"
                  className="w-full rounded-xl border border-[#E2D4DE] px-3.5 py-2 text-sm text-[#261E2D] tabular-nums focus:outline-none focus:border-[#F04E75]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4E3F58] mb-1">
                  FHR — Fetal Heart Rate (BPM)
                </label>
                <input
                  type="number"
                  step="1"
                  value={form.fhrBpm}
                  onChange={(e) => updateField('fhrBpm', e.target.value)}
                  placeholder="Not available in report"
                  className="w-full rounded-xl border border-[#E2D4DE] px-3.5 py-2 text-sm text-[#261E2D] tabular-nums focus:outline-none focus:border-[#F04E75]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4E3F58] mb-1">
                  Placental Position
                </label>
                <input
                  type="text"
                  value={form.placentalPosition}
                  onChange={(e) => updateField('placentalPosition', e.target.value)}
                  placeholder="Not available in report"
                  className="w-full rounded-xl border border-[#E2D4DE] px-3.5 py-2 text-sm text-[#261E2D] focus:outline-none focus:border-[#F04E75]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4E3F58] mb-1">
                  Amniotic Fluid Measurement
                </label>
                <input
                  type="text"
                  value={form.amnioticFluid}
                  onChange={(e) => updateField('amnioticFluid', e.target.value)}
                  placeholder="Not available in report"
                  className="w-full rounded-xl border border-[#E2D4DE] px-3.5 py-2 text-sm text-[#261E2D] focus:outline-none focus:border-[#F04E75]"
                />
              </div>
            </div>

            {/* Optional Hadlock formula helper if report omitted EFW but contains HC, AC, FL */}
            {!form.efwGrams.trim() && hadlockSuggestion && (
              <div className="rounded-xl bg-[#F7F3FB] border border-[#E5DBF2] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 text-xs text-[#4C3D63]">
                  <Calculator className="w-4 h-4 text-[#7D669E] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-[#261E2D]">
                      EFW was not printed in the report. Calculate using {hadlockSuggestion.formulaName}?
                    </p>
                    <p className="text-[#6B5D73] mt-0.5">
                      Computed value: <strong className="tabular-nums">{hadlockSuggestion.grams} g</strong> ({hadlockSuggestion.uncertaintyNote})
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={applyHadlockWeight}
                  className="px-3 py-1.5 rounded-lg bg-white border border-[#D9CBEB] text-xs font-medium text-[#5A4280] hover:bg-[#F3ECFB] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Use Calculated EFW
                </button>
              </div>
            )}

            {/* Sync gestational age checkbox */}
            {parseOptionalNumber(form.gestationalAgeWeeks) !== null && (
              <label className="flex items-center gap-2.5 text-xs text-[#4E3F58] pt-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={form.syncProfileGa}
                  onChange={(e) => updateField('syncProfileGa', e.target.checked)}
                  className="rounded border-[#D8C5D2] accent-[#F04E75] w-4 h-4"
                />
                <span>
                  Update my dashboard gestational week &amp; 3D visualizer to Week{' '}
                  <strong className="tabular-nums">{form.gestationalAgeWeeks}</strong>
                  {form.gestationalAgeDays ? `, Day ${form.gestationalAgeDays}` : ''}
                </span>
              </label>
            )}

            <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-[#F1E6ED]">
              <button
                type="button"
                disabled={stage === 'saving'}
                onClick={() => void resetUpload()}
                className="px-4 py-2.5 rounded-xl border border-[#E2D4DE] text-sm font-medium text-[#5A4C63] hover:bg-[#FAF4F7] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={stage === 'saving'}
                onClick={() => void handleConfirmSave()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#F04E75] hover:bg-[#DD3E65] disabled:opacity-60 text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {stage === 'saving' ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Saving &amp; Generating Explanation…
                  </>
                ) : (
                  'Confirm & Save Report'
                )}
              </button>
            </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
