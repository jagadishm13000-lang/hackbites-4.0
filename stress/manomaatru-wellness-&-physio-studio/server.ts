import "dotenv/config";
import express from "express";
import type { Request, Response } from "express";
import fs from "fs";
import path from "path";
import { GoogleGenAI, Type } from "@google/genai";
import { createServer as createViteServer } from "vite";

const PORT = Number(process.env.PORT) || 3000;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    throw new Error(
      "GEMINI_API_KEY is not configured. Please set a valid Gemini API key in Settings > Secrets."
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function stripBase64Prefix(dataUrl: string): { base64: string; mimeType: string } {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (match) {
    return { mimeType: match[1], base64: match[2] };
  }
  return { mimeType: "image/jpeg", base64: dataUrl };
}

function parseGeminiError(error: unknown): { status: number; message: string } {
  const errObj = error as { status?: number; message?: string };
  const rawMessage = errObj?.message || "Unexpected error communicating with Gemini API.";
  const status = typeof errObj?.status === "number" ? errObj.status : 500;

  if (rawMessage.includes("API_KEY_INVALID") || status === 400 || status === 403) {
    return {
      status: status === 403 ? 403 : 400,
      message:
        "Gemini API key could not be validated. Please check your key in Settings > Secrets.",
    };
  }
  if (rawMessage.includes("RESOURCE_EXHAUSTED") || status === 429) {
    return {
      status: 429,
      message:
        "Gemini API rate limit reached. Please wait a moment and try again.",
    };
  }
  return { status, message: rawMessage };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "15mb" }));

  // Serve MediaPipe WASM runtime files locally so PoseLandmarker works reliably
  const wasmDir = path.resolve(process.cwd(), "node_modules/@mediapipe/tasks-vision/wasm");
  if (fs.existsSync(wasmDir)) {
    app.use(
      "/mediapipe-wasm",
      express.static(wasmDir, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith(".wasm")) {
            res.setHeader("Content-Type", "application/wasm");
          } else if (filePath.endsWith(".js")) {
            res.setHeader("Content-Type", "application/javascript");
          }
        },
      })
    );
  }

  // 1. Posture Snapshot Form Check (Gemini Multimodal)
  app.post("/api/posture/analyze", async (req: Request, res: Response) => {
    try {
      const {
        imageBase64,
        mimeType,
        stage,
        routineName,
        routineTarget,
        jointAngles,
        alignmentScore,
        trackingConfidence,
        visibleRegion,
        framingMode,
        visibleLandmarkNames,
        missingLandmarkNames,
        language,
      } = req.body ?? {};

      if (!imageBase64 || typeof imageBase64 !== "string") {
        res.status(400).json({ error: "Captured posture frame is required." });
        return;
      }

      const ai = getAiClient();
      const parsed = stripBase64Prefix(imageBase64);
      const effectiveMime = mimeType || parsed.mimeType || "image/jpeg";

      const formatAngle = (v: unknown) =>
        typeof v === "number" ? `${v} degrees (camera estimate)` : "Not reliably visible in frame";

      const promptText = `You are a board-certified women's health & pelvic floor physiotherapist reviewing a maternal posture snapshot for ManoMaatru Wellness & Physio Studio.

Patient Stage: ${stage || "Trimester 2"}
Selected Routine: ${routineName || "Cat-Cow Pelvic Tilt"} (${routineTarget || "Lumbar & pelvic mobility"})
Camera Framing Mode: ${framingMode || "full-body"}
Detected Visible Region: ${visibleRegion || "unknown"}
Preferred Coaching Language Note: ${language || "English"}

MediaPipe Pose Landmark Visibility Summary:
- Reliably Visible Landmarks: ${Array.isArray(visibleLandmarkNames) && visibleLandmarkNames.length > 0 ? visibleLandmarkNames.join(", ") : "None reliably confirmed"}
- Missing / Out-of-Frame Landmarks: ${Array.isArray(missingLandmarkNames) && missingLandmarkNames.length > 0 ? missingLandmarkNames.join(", ") : "None"}
- Tracking Confidence: ${typeof trackingConfidence === "number" ? `${trackingConfidence}%` : "N/A"}
- Computed Alignment Score: ${typeof alignmentScore === "number" ? `${alignmentScore}%` : "Unable to score (missing required joints)"}

Camera-Estimated Joint Angles (only reliable joints are numeric):
- Spine / Torso Inclination: ${formatAngle(jointAngles?.spineAngle)}
- Shoulder Symmetry Tilt: ${formatAngle(jointAngles?.shoulderTilt)}
- Shoulder Angle: ${formatAngle(jointAngles?.shoulderAngle)}
- Elbow Angle: ${formatAngle(jointAngles?.elbowAngle)}
- Hip Angle: ${formatAngle(jointAngles?.hipAngle)}
- Knee Angle: ${formatAngle(jointAngles?.kneeFlexion)}
- Neck Inclination: ${formatAngle(jointAngles?.neckInclination)}

CRITICAL ACCURACY RULES:
1. Evaluate ONLY the posture and body parts actually visible in the image and MediaPipe telemetry.
2. NEVER invent, guess, or assume positions of hidden, cropped, or out-of-frame body parts.
3. Explicitly state any limitations caused by 2D camera angle, occlusion, lighting, or missing body parts in the "limitations" field.
4. Provide warm, clinically safe guidance tailored strictly to ${stage || "Trimester 2"} without claiming a snapshot or score proves medical safety.
5. Keep all text plain prose without markdown or emojis.`;

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: effectiveMime,
                data: parsed.base64,
              },
            },
            { text: promptText },
          ],
        },
        config: {
          systemInstruction:
            "You are a specialist prenatal and postpartum physiotherapist. Return strictly valid JSON matching the requested schema. Never invent invisible body positions, never output emojis, and never give unsafe abdominal crunch/prone instructions.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              alignmentGrade: {
                type: Type.STRING,
                description:
                  "One of: Optimal, Needs Gentle Adjustment, Pause & Modify, Insufficient Framing",
              },
              overallAssessment: {
                type: Type.STRING,
                description:
                  "Two-sentence clinical summary of the observed posture using only visible body parts.",
              },
              keyObservations: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description:
                  "Three concise biomechanical observations strictly about visible joints and posture.",
              },
              modificationTip: {
                type: Type.STRING,
                description:
                  "Exercise-specific prop or form correction safe for this stage.",
              },
              breathCue: {
                type: Type.STRING,
                description:
                  "Coordinated inhalation/exhalation cue to avoid breath-holding.",
              },
              limitations: {
                type: Type.STRING,
                description:
                  "Clear explanation of camera angle, 2D projection, or missing body part limitations.",
              },
              safetyCheck: {
                type: Type.STRING,
                description:
                  "Stage-specific red-flag reminder and medical clearance note.",
              },
            },
            required: [
              "alignmentGrade",
              "overallAssessment",
              "keyObservations",
              "modificationTip",
              "breathCue",
              "limitations",
              "safetyCheck",
            ],
          },
        },
      });

      const jsonText = (response.text ?? "{}").trim();
      const result = JSON.parse(jsonText);
      res.json(result);
    } catch (error) {
      const { status, message } = parseGeminiError(error);
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`ManoMaatru Wellness & Physio Studio running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
