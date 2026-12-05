import { useCallback, useEffect, useRef, useState } from "react";
import { FilesetResolver, PoseLandmarker } from "@mediapipe/tasks-vision";
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  FileDown,
  FlipHorizontal,
  History,
  Info,
  Loader2,
  Play,
  RefreshCw,
  RotateCcw,
  ScanEye,
  ShieldAlert,
  SlidersHorizontal,
  User,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  PHYSIO_ROUTINES,
  VOICE_COACH_SCRIPTS,
  type VoiceCueEvent,
} from "../data/routines";
import type {
  CameraFramingMode,
  ExercisePhase,
  FeedbackSeverity,
  JointAngles,
  MaternalStage,
  PostureAnalysisResult,
  SessionReportData,
  VisibleBodyRegion,
  VoiceLanguage,
} from "../types";
import {
  generateSessionPdf,
  loadSavedReports,
  saveReportToHistory,
} from "../utils/pdfReport";
import {
  createInitialMachineState,
  drawClinicalSkeleton,
  drawDemoSceneBackground,
  evaluatePoseStrict,
  generateDemoLandmarks,
  LANDMARK_NAMES,
  LandmarkSmoother,
  stepExerciseStateMachine,
  type ExerciseMachineState,
  type PoseEvaluation,
} from "../utils/poseMath";

interface LiveCameraCoachProps {
  stage: MaternalStage;
}

const REGION_LABELS: Record<VisibleBodyRegion, string> = {
  none: "No pose detected",
  "arm-only": "Arm only",
  "upper-body": "Upper body",
  "lower-body": "Lower body",
  partial: "Partial body",
  "full-body": "Full body (33 pts)",
};

export function LiveCameraCoach({ stage }: LiveCameraCoachProps) {
  const [selectedRoutineId, setSelectedRoutineId] = useState<string>(
    PHYSIO_ROUTINES[0].id
  );
  const selectedRoutine =
    PHYSIO_ROUTINES.find((r) => r.id === selectedRoutineId) ?? PHYSIO_ROUTINES[0];

  const [mode, setMode] = useState<"idle" | "camera" | "demo">("idle");
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  const [hasMultipleCameras, setHasMultipleCameras] = useState<boolean>(true);
  const [framingMode, setFramingMode] = useState<CameraFramingMode>(
    selectedRoutine.preferredFraming
  );
  const [showCalibrationGuide, setShowCalibrationGuide] =
    useState<boolean>(true);
  const [showAngleLabels, setShowAngleLabels] = useState<boolean>(true);

  const [cameraError, setCameraError] = useState<string | null>(null);
  const [modelStatus, setModelStatus] = useState<
    "unloaded" | "loading" | "ready" | "error"
  >("unloaded");
  const [modelError, setModelError] = useState<string | null>(null);

  // Talking Voice Coach state
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(false);
  const [voiceLang, setVoiceLang] = useState<VoiceLanguage>("en-IN");
  const [lastSpokenText, setLastSpokenText] = useState<string>("");

  // Live Pose Evaluation & State Machine UI state
  const [alignmentScore, setAlignmentScore] = useState<number | null>(null);
  const [trackingConfidence, setTrackingConfidence] = useState<number>(0);
  const [visibleRegion, setVisibleRegion] = useState<VisibleBodyRegion>("none");
  const [visibleLandmarkCount, setVisibleLandmarkCount] = useState<number>(0);
  const [hasRequiredJoints, setHasRequiredJoints] = useState<boolean>(false);
  const [severity, setSeverity] = useState<FeedbackSeverity>("insufficient");
  const [feedbackHeadline, setFeedbackHeadline] = useState<string>(
    "Ready for camera calibration. Choose Live Camera or Demo Sample Posture Mode."
  );
  const [feedbackDetail, setFeedbackDetail] = useState<string>(
    "Position your device 1.5–2 m away in balanced front lighting."
  );
  const [outOfFrameWarning, setOutOfFrameWarning] = useState<string | null>(
    null
  );
  const [jointAngles, setJointAngles] = useState<JointAngles>({
    spineAngle: null,
    shoulderTilt: null,
    kneeFlexion: null,
    hipAngle: null,
    elbowAngle: null,
    shoulderAngle: null,
    neckInclination: null,
  });
  const [exercisePhase, setExercisePhase] = useState<ExercisePhase>("Ready");
  const [holdElapsed, setHoldElapsed] = useState<number>(0);
  const [repsCompleted, setRepsCompleted] = useState<number>(0);

  // Session Report & Telemetry state
  const [userName, setUserName] = useState<string>("");
  const [sessionDurationSec, setSessionDurationSec] = useState<number>(0);
  const [avgScorePreview, setAvgScorePreview] = useState<number | null>(null);
  const [bestScorePreview, setBestScorePreview] = useState<number | null>(null);
  const [savedReports, setSavedReports] = useState<SessionReportData[]>(() =>
    loadSavedReports()
  );
  const [showReportHistory, setShowReportHistory] = useState<boolean>(false);
  const [reportNotice, setReportNotice] = useState<string | null>(null);

  // Gemini Snapshot Analysis state
  const [analyzingSnapshot, setAnalyzingSnapshot] = useState<boolean>(false);
  const [snapshotThumb, setSnapshotThumb] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] =
    useState<PostureAnalysisResult | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const landmarkerRef = useRef<PoseLandmarker | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastVideoTimeRef = useRef<number>(-1);
  const demoStartRef = useRef<number>(performance.now());
  const lastTickRef = useRef<number>(performance.now());

  const smootherRef = useRef<LandmarkSmoother>(new LandmarkSmoother());
  const machineRef = useRef<ExerciseMachineState>(createInitialMachineState());
  const lastEvaluationRef = useRef<PoseEvaluation | null>(null);

  // Session telemetry refs
  const sessionStartMsRef = useRef<number | null>(null);
  const lastTelemetrySyncRef = useRef<number>(0);
  const scoreSamplesRef = useRef<number[]>([]);
  const feedbackLogRef = useRef<Set<string>>(new Set());

  // Voice Coach cadence refs
  const lastSpokenAtRef = useRef<number>(0);
  const lastSpokenEventRef = useRef<string>("");
  const greenCycleIdxRef = useRef<number>(0);

  // Refs synced for animation loop
  const routineRef = useRef(selectedRoutine);
  routineRef.current = selectedRoutine;
  const framingRef = useRef(framingMode);
  framingRef.current = framingMode;
  const showAnglesRef = useRef(showAngleLabels);
  showAnglesRef.current = showAngleLabels;
  const voiceRef = useRef({ enabled: voiceEnabled, lang: voiceLang });
  voiceRef.current = { enabled: voiceEnabled, lang: voiceLang };

  const speakText = useCallback(
    (text: string, lang: VoiceLanguage, force = false) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window))
        return;
      if (!force && !voiceRef.current.enabled) return;
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = lang;
        utterance.rate = 0.92;
        utterance.pitch = 1.0;
        window.speechSynthesis.speak(utterance);
        setLastSpokenText(text);
      } catch {
        // Ignore if browser blocks audio before gesture
      }
    },
    []
  );

  // Check available video input devices
  useEffect(() => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    navigator.mediaDevices
      .enumerateDevices()
      .then((devices) => {
        const videoInputs = devices.filter((d) => d.kind === "videoinput");
        setHasMultipleCameras(videoInputs.length > 1);
      })
      .catch(() => {
        // Ignore enumeration errors
      });
  }, []);

  const resetSessionTelemetry = useCallback((restartClock = false) => {
    sessionStartMsRef.current = restartClock ? performance.now() : null;
    lastTelemetrySyncRef.current = 0;
    scoreSamplesRef.current = [];
    feedbackLogRef.current = new Set();
    setSessionDurationSec(0);
    setAvgScorePreview(null);
    setBestScorePreview(null);
    setReportNotice(null);
  }, []);

  const modeRef = useRef(mode);
  modeRef.current = mode;

  // Reset state cleanly when switching exercises
  useEffect(() => {
    smootherRef.current.reset();
    machineRef.current = createInitialMachineState();
    lastEvaluationRef.current = null;
    setFramingMode(selectedRoutine.preferredFraming);
    setExercisePhase("Ready");
    setHoldElapsed(0);
    setRepsCompleted(0);
    setAlignmentScore(null);
    setAnalysisResult(null);
    setAnalysisError(null);
    setSnapshotThumb(null);
    demoStartRef.current = performance.now();
    resetSessionTelemetry(modeRef.current !== "idle");
  }, [selectedRoutine, resetSessionTelemetry]);

  // Initialize MediaPipe PoseLandmarker
  const ensurePoseLandmarker = useCallback(async () => {
    if (landmarkerRef.current) {
      setModelStatus("ready");
      return landmarkerRef.current;
    }
    setModelStatus("loading");
    setModelError(null);
    try {
      const fileset = await FilesetResolver.forVisionTasks("/mediapipe-wasm");
      let instance: PoseLandmarker;
      try {
        instance = await PoseLandmarker.createFromOptions(fileset, {
          baseOptions: {
            modelAssetPath: "/models/pose_landmarker_lite.task",
            delegate: "GPU",
          },
          runningMode: "VIDEO",
          numPoses: 1,
          minPoseDetectionConfidence: 0.55,
          minPosePresenceConfidence: 0.55,
          minTrackingConfidence: 0.55,
        });
      } catch {
        instance = await PoseLandmarker.createFromOptions(fileset, {
          baseOptions: {
            modelAssetPath: "/models/pose_landmarker_lite.task",
            delegate: "CPU",
          },
          runningMode: "VIDEO",
          numPoses: 1,
          minPoseDetectionConfidence: 0.55,
          minPosePresenceConfidence: 0.55,
          minTrackingConfidence: 0.55,
        });
      }
      landmarkerRef.current = instance;
      setModelStatus("ready");
      return instance;
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Unable to initialize MediaPipe Pose Landmarker.";
      setModelStatus("error");
      setModelError(msg);
      return null;
    }
  }, []);

  const stopCameraStream = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startLiveCamera = useCallback(
    async (requestedFacing: "user" | "environment" = facingMode) => {
      setCameraError(null);
      stopCameraStream();
      smootherRef.current.reset();
      machineRef.current = createInitialMachineState();
      lastVideoTimeRef.current = -1;

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError(
          "Camera API is unavailable in this browser context. Use Demo Sample Posture Mode to test pose tracking."
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: requestedFacing },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setMode("camera");
        setShowCalibrationGuide(false);
        resetSessionTelemetry(true);
        await ensurePoseLandmarker();

        if (voiceRef.current.enabled) {
          const script = VOICE_COACH_SCRIPTS[voiceRef.current.lang];
          speakText(script.starting, voiceRef.current.lang, true);
          lastSpokenAtRef.current = performance.now();
          lastSpokenEventRef.current = "starting";
        }
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : "Camera permission denied or no webcam available.";
        setCameraError(
          `Camera access failed (${msg}). Please grant permission or use Demo Sample Posture Mode.`
        );
        setMode("idle");
      }
    },
    [ensurePoseLandmarker, facingMode, resetSessionTelemetry, speakText, stopCameraStream]
  );

  const startDemoMode = useCallback(() => {
    stopCameraStream();
    setCameraError(null);
    smootherRef.current.reset();
    machineRef.current = createInitialMachineState();
    demoStartRef.current = performance.now();
    lastTickRef.current = performance.now();
    resetSessionTelemetry(true);
    setMode("demo");
    setShowCalibrationGuide(false);

    if (voiceRef.current.enabled) {
      const script = VOICE_COACH_SCRIPTS[voiceRef.current.lang];
      speakText(script.starting, voiceRef.current.lang, true);
      lastSpokenAtRef.current = performance.now();
      lastSpokenEventRef.current = "starting";
    }
  }, [resetSessionTelemetry, speakText, stopCameraStream]);

  const stopSession = useCallback(() => {
    stopCameraStream();
    smootherRef.current.reset();
    machineRef.current = createInitialMachineState();
    lastEvaluationRef.current = null;
    setMode("idle");
    setAlignmentScore(null);
    setTrackingConfidence(0);
    setVisibleRegion("none");
    setVisibleLandmarkCount(0);
    setHasRequiredJoints(false);
    setSeverity("insufficient");
    setExercisePhase("Ready");
    setHoldElapsed(0);
    setFeedbackHeadline(
      "Session paused. Select Start Live Camera or Demo Sample Posture Mode."
    );
    setFeedbackDetail(
      "Position your device so your target exercise body region is clearly visible."
    );
    setOutOfFrameWarning(null);
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }, [stopCameraStream]);

  const handleToggleFacing = () => {
    const next = facingMode === "user" ? "environment" : "user";
    setFacingMode(next);
    if (mode === "camera") {
      void startLiveCamera(next);
    }
  };

  // Real-time Pose Evaluation, State Machine, and Talking Voice Coach loop
  useEffect(() => {
    if (mode === "idle") return;

    let cancelled = false;
    lastTickRef.current = performance.now();

    const maybeSpeakFromState = (
      evalRes: PoseEvaluation,
      machine: ExerciseMachineState,
      justCompletedRep: boolean,
      nowMs: number
    ) => {
      if (!voiceRef.current.enabled) return;
      const scripts = VOICE_COACH_SCRIPTS[voiceRef.current.lang];

      if (justCompletedRep) {
        speakText(
          scripts.repDone(machine.repsCompleted),
          voiceRef.current.lang,
          true
        );
        lastSpokenAtRef.current = nowMs;
        lastSpokenEventRef.current = "repDone";
        return;
      }

      const elapsedSinceSpeech = nowMs - lastSpokenAtRef.current;

      // Priority 1: Tracking lost / partial out of frame (cooldown 8s)
      if (!evalRes.hasRequiredExerciseJoints) {
        const key: VoiceCueEvent =
          evalRes.voiceEvent === "trackingLost"
            ? "trackingLost"
            : "partialOutOfFrame";
        if (
          (lastSpokenEventRef.current !== key && elapsedSinceSpeech > 3500) ||
          elapsedSinceSpeech > 8500
        ) {
          speakText(scripts[key], voiceRef.current.lang);
          lastSpokenAtRef.current = nowMs;
          lastSpokenEventRef.current = key;
        }
        return;
      }

      // Priority 2: Resting after rep
      if (machine.phase === "Resting") {
        if (
          lastSpokenEventRef.current !== "resting" &&
          elapsedSinceSpeech > 2500
        ) {
          speakText(scripts.resting, voiceRef.current.lang);
          lastSpokenAtRef.current = nowMs;
          lastSpokenEventRef.current = "resting";
        }
        return;
      }

      const resolveCue = (k: Exclude<VoiceCueEvent, "repDone">) => scripts[k];

      // Priority 3: Coral / Amber correction
      if (evalRes.severity === "coral" || evalRes.severity === "amber") {
        const key: Exclude<VoiceCueEvent, "repDone"> =
          evalRes.voiceEvent === "repDone" ? "coralReposition" : evalRes.voiceEvent;
        if (
          (lastSpokenEventRef.current !== key && elapsedSinceSpeech > 3000) ||
          elapsedSinceSpeech > 6500
        ) {
          speakText(resolveCue(key), voiceRef.current.lang);
          lastSpokenAtRef.current = nowMs;
          lastSpokenEventRef.current = key;
        }
        return;
      }

      // Priority 4: Phase transition cues (starting movement / returning to start)
      if (
        machine.phase === "Starting movement" &&
        lastSpokenEventRef.current !== "slowlyIntoPosition" &&
        elapsedSinceSpeech > 3200
      ) {
        speakText(resolveCue("slowlyIntoPosition"), voiceRef.current.lang);
        lastSpokenAtRef.current = nowMs;
        lastSpokenEventRef.current = "slowlyIntoPosition";
        return;
      }

      if (
        machine.phase === "Returning" &&
        lastSpokenEventRef.current !== "returnToStart" &&
        elapsedSinceSpeech > 2500
      ) {
        speakText(resolveCue("returnToStart"), voiceRef.current.lang);
        lastSpokenAtRef.current = nowMs;
        lastSpokenEventRef.current = "returnToStart";
        return;
      }

      // Priority 5: Green encouraging / breathing / balance cues (every 7.5s)
      if (evalRes.severity === "green" && elapsedSinceSpeech > 7500) {
        const greenRotation: Exclude<VoiceCueEvent, "repDone">[] = [
          "excellent",
          "shoulderGood",
          "breathe",
          "maintainBalance",
          "moveSlowly",
        ];
        const cueKey =
          greenRotation[greenCycleIdxRef.current % greenRotation.length];
        greenCycleIdxRef.current += 1;
        speakText(resolveCue(cueKey), voiceRef.current.lang);
        lastSpokenAtRef.current = nowMs;
        lastSpokenEventRef.current = cueKey;
      }
    };

    const applyEvaluationResult = (
      landmarks: Parameters<typeof evaluatePoseStrict>[0],
      mirrorX: boolean,
      ctx: CanvasRenderingContext2D,
      canvasW: number,
      canvasH: number,
      isDemo = false
    ) => {
      const nowMs = performance.now();
      const dtSec = Math.min(0.25, Math.max(0, (nowMs - lastTickRef.current) / 1000));
      lastTickRef.current = nowMs;

      const evalRes = evaluatePoseStrict(
        landmarks,
        routineRef.current,
        framingRef.current,
        smootherRef.current
      );
      lastEvaluationRef.current = evalRes;

      if (landmarks && landmarks.length >= 33) {
        drawClinicalSkeleton(
          ctx,
          canvasW,
          canvasH,
          landmarks,
          evalRes,
          mirrorX,
          showAnglesRef.current,
          { isDemo }
        );
      }

      const { next, justCompletedRep } = stepExerciseStateMachine(
        machineRef.current,
        evalRes,
        routineRef.current,
        nowMs,
        dtSec
      );
      machineRef.current = next;

      // Sample session telemetry ~1x per second for accurate PDF session reporting
      if (sessionStartMsRef.current === null) {
        sessionStartMsRef.current = nowMs;
      }
      if (nowMs - lastTelemetrySyncRef.current >= 900) {
        lastTelemetrySyncRef.current = nowMs;
        const elapsed = Math.max(
          1,
          Math.round((nowMs - sessionStartMsRef.current) / 1000)
        );
        setSessionDurationSec(elapsed);

        if (evalRes.alignmentScore !== null && evalRes.hasRequiredExerciseJoints) {
          scoreSamplesRef.current.push(evalRes.alignmentScore);
          const samples = scoreSamplesRef.current;
          const sum = samples.reduce((acc, s) => acc + s, 0);
          setAvgScorePreview(Math.round(sum / samples.length));
          setBestScorePreview(Math.max(...samples));
        }
        if (
          evalRes.severity === "amber" ||
          evalRes.severity === "coral" ||
          evalRes.severity === "green"
        ) {
          feedbackLogRef.current.add(evalRes.feedbackHeadline);
        }
      }

      setAlignmentScore(evalRes.alignmentScore);
      setTrackingConfidence(evalRes.trackingConfidence);
      setVisibleRegion(evalRes.visibleRegion);
      setVisibleLandmarkCount(evalRes.visibleLandmarkNames.length);
      setHasRequiredJoints(evalRes.hasRequiredExerciseJoints);
      setSeverity(evalRes.severity);
      setFeedbackHeadline(evalRes.feedbackHeadline);
      setFeedbackDetail(evalRes.feedbackDetail);
      setOutOfFrameWarning(evalRes.outOfFrameWarning);
      setJointAngles(evalRes.angles);
      setExercisePhase(next.phase);
      setHoldElapsed(next.holdElapsedSec);
      setRepsCompleted(next.repsCompleted);

      maybeSpeakFromState(evalRes, next, justCompletedRep, nowMs);
    };

    const frameLoop = () => {
      if (cancelled) return;
      const canvas = canvasRef.current;

      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) {
          if (mode === "demo") {
            const w = 960;
            const h = 540;
            if (canvas.width !== w || canvas.height !== h) {
              canvas.width = w;
              canvas.height = h;
            }
            const elapsedSec = (performance.now() - demoStartRef.current) / 1000;
            const demoLandmarks = generateDemoLandmarks(
              routineRef.current.demoPoseType,
              elapsedSec
            );
            drawDemoSceneBackground(
              ctx,
              w,
              h,
              routineRef.current.demoPoseType,
              demoLandmarks
            );
            applyEvaluationResult(demoLandmarks, false, ctx, w, h, true);
          } else if (mode === "camera") {
            const video = videoRef.current;
            const landmarker = landmarkerRef.current;
            if (
              video &&
              video.readyState >= 2 &&
              video.videoWidth > 0 &&
              video.videoHeight > 0
            ) {
              if (
                canvas.width !== video.videoWidth ||
                canvas.height !== video.videoHeight
              ) {
                canvas.width = video.videoWidth;
                canvas.height = video.videoHeight;
              }

              if (landmarker && video.currentTime !== lastVideoTimeRef.current) {
                lastVideoTimeRef.current = video.currentTime;
                const ts = performance.now();
                landmarker.detectForVideo(video, ts, (result) => {
                  ctx.clearRect(0, 0, canvas.width, canvas.height);
                  const detected =
                    result.landmarks && result.landmarks.length > 0
                      ? result.landmarks[0]
                      : null;
                  applyEvaluationResult(
                    detected,
                    facingMode === "user",
                    ctx,
                    canvas.width,
                    canvas.height,
                    false
                  );
                });
              }
            }
          }
        }
      }

      rafRef.current = requestAnimationFrame(frameLoop);
    };

    rafRef.current = requestAnimationFrame(frameLoop);
    return () => {
      cancelled = true;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [facingMode, mode, speakText]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      stopCameraStream();
      if (landmarkerRef.current) {
        landmarkerRef.current.close();
        landmarkerRef.current = null;
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [stopCameraStream]);

  // Voice Coach toggle handler
  const handleToggleVoice = () => {
    const next = !voiceEnabled;
    setVoiceEnabled(next);
    if (!next) {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    } else {
      const scripts = VOICE_COACH_SCRIPTS[voiceLang];
      const phrase =
        mode === "idle"
          ? scripts.starting
          : lastEvaluationRef.current && !lastEvaluationRef.current.hasRequiredExerciseJoints
          ? scripts.partialOutOfFrame
          : scripts.starting;
      speakText(phrase, voiceLang, true);
      lastSpokenAtRef.current = performance.now();
    }
  };

  const handleReplayLastVoice = () => {
    const scripts = VOICE_COACH_SCRIPTS[voiceLang];
    const toSpeak = lastSpokenText || scripts.starting;
    speakText(toSpeak, voiceLang, true);
  };

  const captureCurrentFrameDataUrl = useCallback((): string | null => {
    const canvas = canvasRef.current;
    if (!canvas || mode === "idle") return null;
    try {
      const exportCanvas = document.createElement("canvas");
      exportCanvas.width = canvas.width || 960;
      exportCanvas.height = canvas.height || 540;
      const exCtx = exportCanvas.getContext("2d");
      if (!exCtx) return null;

      if (mode === "camera" && videoRef.current && videoRef.current.readyState >= 2) {
        const video = videoRef.current;
        if (facingMode === "user") {
          exCtx.save();
          exCtx.translate(exportCanvas.width, 0);
          exCtx.scale(-1, 1);
          exCtx.drawImage(video, 0, 0, exportCanvas.width, exportCanvas.height);
          exCtx.restore();
        } else {
          exCtx.drawImage(video, 0, 0, exportCanvas.width, exportCanvas.height);
        }
      }
      exCtx.drawImage(canvas, 0, 0, exportCanvas.width, exportCanvas.height);
      return exportCanvas.toDataURL("image/jpeg", 0.85);
    } catch {
      return null;
    }
  }, [facingMode, mode]);

  // Capture & Analyze Posture via Gemini Multimodal Backend
  const handleCaptureAnalyze = async () => {
    if (mode === "idle") return;
    const dataUrl = captureCurrentFrameDataUrl();
    if (!dataUrl) {
      setAnalysisError("Unable to initialize snapshot canvas.");
      return;
    }

    setAnalyzingSnapshot(true);
    setAnalysisError(null);
    setSnapshotThumb(dataUrl);

    try {
      const evalSnap = lastEvaluationRef.current;
      const res = await fetch("/api/posture/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: dataUrl,
          mimeType: "image/jpeg",
          stage,
          routineName: selectedRoutine.title,
          routineTarget: selectedRoutine.targetArea,
          jointAngles,
          alignmentScore,
          trackingConfidence,
          visibleRegion: REGION_LABELS[visibleRegion],
          framingMode,
          visibleLandmarkNames: evalSnap?.visibleLandmarkNames ?? [],
          missingLandmarkNames:
            evalSnap?.missingLandmarkNames ?? Object.values(LANDMARK_NAMES),
          language: VOICE_COACH_SCRIPTS[voiceLang].label,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Posture analysis failed.");
      }
      setAnalysisResult(data as PostureAnalysisResult);
    } catch (err) {
      setAnalysisError(
        err instanceof Error ? err.message : "Could not analyze posture snapshot."
      );
    } finally {
      setAnalyzingSnapshot(false);
    }
  };

  const handleDownloadSessionReport = () => {
    const samples = scoreSamplesRef.current;
    const avgScore =
      samples.length > 0
        ? Math.round(samples.reduce((a, b) => a + b, 0) / samples.length)
        : alignmentScore;
    const bestScore =
      samples.length > 0 ? Math.max(...samples) : alignmentScore;

    const liveDuration =
      sessionStartMsRef.current !== null
        ? Math.max(
            sessionDurationSec,
            Math.round((performance.now() - sessionStartMsRef.current) / 1000)
          )
        : sessionDurationSec;

    let improvementObservation =
      "No continuous alignment samples recorded yet; start Live Camera or Demo Sample Mode to track progress.";
    if (samples.length >= 4) {
      const mid = Math.floor(samples.length / 2);
      const firstAvg = Math.round(
        samples.slice(0, mid).reduce((a, b) => a + b, 0) / mid
      );
      const secondAvg = Math.round(
        samples.slice(mid).reduce((a, b) => a + b, 0) / (samples.length - mid)
      );
      const delta = secondAvg - firstAvg;
      if (delta >= 3) {
        improvementObservation = `Posture alignment improved by +${delta}% from the first half (${firstAvg}%) to the second half (${secondAvg}%) of the session.`;
      } else if (delta <= -3) {
        improvementObservation = `Alignment dipped by ${Math.abs(delta)}% later in the session (${firstAvg}% to ${secondAvg}%); consider shorter holds or gentle rest between repetitions.`;
      } else {
        improvementObservation = `Alignment remained steady around ${secondAvg}% across ${samples.length} tracked checkpoints.`;
      }
    } else if (avgScore !== null) {
      improvementObservation = `Initial tracked alignment measured at ${avgScore}% with ${repsCompleted} of ${selectedRoutine.targetReps} repetitions completed.`;
    }

    const feedbackSet = new Set<string>(Array.from(feedbackLogRef.current));
    if (feedbackHeadline && severity !== "insufficient") {
      feedbackSet.add(feedbackHeadline);
    }
    if (analysisResult?.modificationTip) {
      feedbackSet.add(`Gemini Form Cue: ${analysisResult.modificationTip}`);
    }

    const activeSnapshot =
      snapshotThumb || (mode !== "idle" ? captureCurrentFrameDataUrl() : null);
    if (activeSnapshot && !snapshotThumb) {
      setSnapshotThumb(activeSnapshot);
    }

    const report: SessionReportData = {
      id: `mm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      userName: userName.trim() || "Studio Participant",
      exerciseName: selectedRoutine.title,
      sanskritName: selectedRoutine.sanskritName,
      stage,
      sessionDateIso: new Date().toISOString(),
      durationSeconds: liveDuration,
      completedReps: repsCompleted,
      targetReps: selectedRoutine.targetReps,
      averageAlignmentScore: avgScore,
      bestAlignmentScore: bestScore,
      jointAngles: { ...jointAngles },
      correctionFeedback: Array.from(feedbackSet),
      completionStatus:
        repsCompleted >= selectedRoutine.targetReps ? "Completed" : "In Progress",
      improvementObservation,
      safetyNotes: selectedRoutine.safetyWarning,
      snapshotDataUrl: activeSnapshot,
    };

    generateSessionPdf(report);
    const updated = saveReportToHistory(report);
    setSavedReports(updated);
    setReportNotice(
      `Downloaded PDF report for ${report.exerciseName} (${report.completionStatus}).`
    );
  };

  const handleResetSessionCounter = () => {
    machineRef.current = createInitialMachineState();
    setExercisePhase("Ready");
    setHoldElapsed(0);
    setRepsCompleted(0);
    resetSessionTelemetry(mode !== "idle");
    setReportNotice("Session counters reset.");
  };

  const feedbackBannerStyles: Record<FeedbackSeverity, string> = {
    green: "bg-[#E8F1EF] border-[#B7D4CD] text-[#0F4C5C]",
    amber: "bg-[#FEF3C7] border-[#F59E0B]/40 text-[#92400E]",
    coral: "bg-[#FDF3F1] border-[#E9C5BD] text-[#C84B31]",
    insufficient: "bg-[#FDF3F1] border-[#E9C5BD] text-[#8F2D18]",
  };

  const formatDeg = (val: number | null) =>
    val === null ? "Not visible" : `${val}°`;

  const holdDisplay = Math.max(
    0,
    Math.ceil(selectedRoutine.holdSeconds - holdElapsed)
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Column: 5 Trimester-Safe Routines & Stage Notes */}
      <aside className="lg:col-span-4 space-y-4">
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-5">
          <div className="flex items-baseline justify-between mb-4">
            <h2 className="text-lg font-semibold text-[#1E293B]">
              Therapeutic Routines
            </h2>
            <span className="text-xs text-[#64748B] font-mono tabular-nums">
              5 protocols
            </span>
          </div>

          <div className="space-y-2">
            {PHYSIO_ROUTINES.map((routine, idx) => {
              const isSelected = routine.id === selectedRoutine.id;
              return (
                <button
                  key={routine.id}
                  type="button"
                  onClick={() => setSelectedRoutineId(routine.id)}
                  className={`w-full text-left p-3.5 rounded-lg border transition-colors ${
                    isSelected
                      ? "bg-[#E8F1EF] border-[#0F4C5C] text-[#1E293B]"
                      : "bg-white border-[#E5E7EB] text-[#1E293B] hover:bg-[#FAF9F6]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-sm font-semibold leading-snug">
                      0{idx + 1}. {routine.title}
                    </span>
                    <span className="text-xs font-mono tabular-nums text-[#0F4C5C] shrink-0">
                      {routine.holdSeconds}s
                    </span>
                  </div>
                  <p className="text-xs text-[#475569] mt-1">
                    {routine.targetArea} · {routine.targetReps} reps ·{" "}
                    {routine.sanskritName}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Routine Clinical Guidance */}
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-5 space-y-4">
          <div>
            <p className="text-xs font-medium text-[#0F4C5C]">
              Active Stage Guidance · {stage}
            </p>
            <h3 className="text-base font-semibold text-[#1E293B] mt-1">
              {selectedRoutine.title}
            </h3>
            <p className="text-sm text-[#475569] mt-1.5 leading-relaxed">
              {selectedRoutine.stageNotes[stage]}
            </p>
          </div>

          <div className="pt-3 border-t border-[#E5E7EB]">
            <p className="text-xs font-semibold text-[#1E293B] mb-1">
              Expected Camera Framing
            </p>
            <p className="text-xs text-[#475569]">
              {selectedRoutine.expectedVisibilityLabel}
            </p>
          </div>

          <div className="pt-3 border-t border-[#E5E7EB]">
            <p className="text-xs font-semibold text-[#1E293B] mb-2">
              Form Checkpoints
            </p>
            <ul className="space-y-1.5 text-sm text-[#475569]">
              {selectedRoutine.checkpoints.map((cp, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="font-mono text-xs text-[#0F4C5C] mt-0.5 tabular-nums">
                    {i + 1}.
                  </span>
                  <span>{cp}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-[#FDF3F1] border border-[#E9C5BD] rounded-lg p-3.5">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-[#C84B31] shrink-0 mt-0.5" />
              <p className="text-xs text-[#8F2D18] leading-relaxed">
                <strong className="font-semibold">Safety Pause: </strong>
                {selectedRoutine.safetyWarning}
              </p>
            </div>
          </div>
        </div>
      </aside>

      {/* Right Column: Camera Calibration, Synchronized Skeleton Viewport, Telemetry & Gemini */}
      <section className="lg:col-span-8 space-y-5">
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-5">
          {/* Primary Camera & Voice Coach Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E5E7EB]">
            <div className="flex flex-wrap items-center gap-2">
              {mode !== "camera" ? (
                <button
                  type="button"
                  onClick={() => void startLiveCamera()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-[#0F4C5C] text-white hover:bg-[#0B3A47] transition-colors whitespace-nowrap shrink-0"
                >
                  <Camera className="w-4 h-4" />
                  Start Live Camera
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopSession}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-[#1E293B] text-white hover:bg-[#334155] transition-colors whitespace-nowrap shrink-0"
                >
                  <CameraOff className="w-4 h-4" />
                  Stop Camera
                </button>
              )}

              {hasMultipleCameras && (
                <button
                  type="button"
                  onClick={handleToggleFacing}
                  className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium bg-[#E8F1EF] text-[#0F4C5C] hover:bg-[#D7E8E4] transition-colors whitespace-nowrap shrink-0"
                >
                  <FlipHorizontal className="w-4 h-4" />
                  {facingMode === "user" ? "Front Camera" : "Back Camera"}
                </button>
              )}

              {mode !== "demo" ? (
                <button
                  type="button"
                  onClick={startDemoMode}
                  className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium border border-[#E5E7EB] bg-[#FAF9F6] text-[#1E293B] hover:bg-[#E8F1EF] transition-colors whitespace-nowrap shrink-0"
                >
                  <Play className="w-3.5 h-3.5 text-[#0F4C5C]" />
                  Demo Sample Mode
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopSession}
                  className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium border border-[#0F4C5C] bg-[#E8F1EF] text-[#0F4C5C] hover:bg-[#D7E8E4] transition-colors whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Exit Demo
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowCalibrationGuide((s) => !s)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-[#E5E7EB] bg-white text-[#475569] hover:text-[#1E293B] transition-colors whitespace-nowrap shrink-0"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Setup Guide
              </button>

              <button
                type="button"
                onClick={() => setShowAngleLabels((a) => !a)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-[#E5E7EB] bg-white text-[#475569] hover:text-[#1E293B] transition-colors whitespace-nowrap shrink-0"
              >
                {showAngleLabels ? (
                  <Eye className="w-3.5 h-3.5 text-[#0F4C5C]" />
                ) : (
                  <EyeOff className="w-3.5 h-3.5" />
                )}
                Angles
              </button>
            </div>

            {/* Real-Time Talking Voice Coach Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleToggleVoice}
                aria-pressed={voiceEnabled}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                  voiceEnabled
                    ? "bg-[#0F4C5C] text-white border-[#0F4C5C]"
                    : "bg-white text-[#1E293B] border-[#E5E7EB] hover:bg-[#FAF9F6]"
                }`}
              >
                {voiceEnabled ? (
                  <Volume2 className="w-4 h-4" />
                ) : (
                  <VolumeX className="w-4 h-4" />
                )}
                Voice Coach {voiceEnabled ? "ON" : "OFF"}
              </button>

              <div className="inline-flex items-center p-0.5 bg-[#FAF9F6] border border-[#E5E7EB] rounded-lg">
                {(["en-IN", "kn-IN", "hi-IN"] as VoiceLanguage[]).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => {
                      setVoiceLang(lang);
                      if (voiceEnabled) {
                        speakText(
                          VOICE_COACH_SCRIPTS[lang].breathe,
                          lang,
                          true
                        );
                      }
                    }}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      voiceLang === lang
                        ? "bg-white text-[#0F4C5C] border border-[#E5E7EB]"
                        : "text-[#475569] hover:text-[#1E293B]"
                    }`}
                  >
                    {VOICE_COACH_SCRIPTS[lang].nativeLabel}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleReplayLastVoice}
                title="Repeat last voice instruction"
                className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium border border-[#E5E7EB] bg-[#FAF9F6] text-[#1E293B] hover:bg-[#E8F1EF] transition-colors whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Repeat
              </button>
            </div>
          </div>

          {/* Camera Framing & Calibration Guide */}
          {showCalibrationGuide && (
            <div className="mt-4 bg-[#FAF9F6] border border-[#E5E7EB] rounded-lg p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[#0F4C5C]">
                    Camera Calibration &amp; Framing Mode
                  </p>
                  <p className="text-xs text-[#475569] mt-0.5">
                    Select how much of your body fits in camera view. Missing joints are never fabricated.
                  </p>
                </div>
                <div className="inline-flex items-center p-0.5 bg-white border border-[#E5E7EB] rounded-lg">
                  {(
                    [
                      { id: "full-body", label: "Full-Body View" },
                      { id: "upper-body", label: "Upper-Body View" },
                      { id: "lower-body", label: "Lower-Body View" },
                    ] as { id: CameraFramingMode; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFramingMode(opt.id)}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        framingMode === opt.id
                          ? "bg-[#0F4C5C] text-white"
                          : "text-[#475569] hover:text-[#1E293B]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#E5E7EB] text-xs text-[#475569]">
                <div>
                  <strong className="font-semibold text-[#1E293B]">
                    Lighting:
                  </strong>{" "}
                  Face a bright window or soft room light; avoid strong backlighting behind you.
                </div>
                <div>
                  <strong className="font-semibold text-[#1E293B]">
                    Distance:
                  </strong>{" "}
                  Place device 1.5–2 m away at hip/chest height on a stable shelf or tripod.
                </div>
                <div>
                  <strong className="font-semibold text-[#1E293B]">
                    Positioning:
                  </strong>{" "}
                  {selectedRoutine.expectedVisibilityLabel}.
                </div>
              </div>
            </div>
          )}

          {/* Camera / Model Errors */}
          {(cameraError || modelError) && (
            <div className="mt-4 bg-[#FDF3F1] border border-[#E9C5BD] rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-[#C84B31] shrink-0 mt-0.5" />
                <p className="text-sm text-[#8F2D18]">
                  {cameraError || modelError}
                </p>
              </div>
              {mode !== "demo" && (
                <button
                  type="button"
                  onClick={startDemoMode}
                  className="px-3 py-1.5 rounded-md text-xs font-medium bg-[#C84B31] text-white hover:bg-[#A63B24] transition-colors whitespace-nowrap shrink-0"
                >
                  Use Demo Sample Mode
                </button>
              )}
            </div>
          )}

          {/* Synchronized Video + MediaPipe 33-Landmark Canvas Overlay */}
          <div className="mt-4 relative w-full aspect-video rounded-xl overflow-hidden bg-[#142126] border border-[#E5E7EB]">
            {/* Both video and canvas use object-contain so normalized coordinates align 1:1 */}
            <video
              ref={videoRef}
              playsInline
              muted
              className={`absolute inset-0 w-full h-full object-contain ${
                mode === "camera" ? "block" : "hidden"
              } ${facingMode === "user" ? "-scale-x-100" : ""}`}
            />
            <canvas
              ref={canvasRef}
              className={`absolute inset-0 w-full h-full object-contain pointer-events-none ${
                mode === "idle" ? "hidden" : "block"
              }`}
            />

            {mode === "idle" && (
              <div className="absolute inset-0 bg-[#FAF9F6] flex flex-col items-center justify-center p-6 text-center">
                <div className="w-12 h-12 rounded-full bg-[#E8F1EF] flex items-center justify-center text-[#0F4C5C] mb-3">
                  <Camera className="w-6 h-6" />
                </div>
                <h3 className="text-base font-semibold text-[#1E293B]">
                  Live 33-Landmark Physiotherapy Studio
                </h3>
                <p className="text-sm text-[#475569] max-w-md mt-1.5 leading-relaxed">
                  Real-time MediaPipe tracking detects your visible joints only—supporting full-body, upper-body, lower-body, and arm-only views without fabricating hidden landmarks.
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => void startLiveCamera()}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-[#0F4C5C] text-white hover:bg-[#0B3A47] transition-colors whitespace-nowrap shrink-0"
                  >
                    <Camera className="w-4 h-4" />
                    Enable Live Camera
                  </button>
                  <button
                    type="button"
                    onClick={startDemoMode}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-[#E8F1EF] text-[#0F4C5C] hover:bg-[#D7E8E4] transition-colors whitespace-nowrap shrink-0"
                  >
                    <Play className="w-4 h-4" />
                    Try Demo Sample Mode
                  </button>
                </div>
              </div>
            )}

            {mode === "camera" && modelStatus === "loading" && (
              <div className="absolute inset-0 bg-[#142126]/75 flex items-center justify-center text-white">
                <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-lg bg-[#0F4C5C] text-sm font-medium">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Initializing MediaPipe 33-Point PoseLandmarker
                </div>
              </div>
            )}
          </div>

          {/* Primary Live Performance Metrics Row */}
          <div className="mt-4 pt-4 border-t border-[#E5E7EB] grid grid-cols-2 sm:grid-cols-6 gap-4 items-center">
            <div>
              <p className="text-xs text-[#64748B]">Alignment Score</p>
              <p className="text-xl font-semibold font-mono tabular-nums text-[#0F4C5C]">
                {mode === "idle" || alignmentScore === null
                  ? "—"
                  : `${alignmentScore}%`}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#64748B]">Hold Timer</p>
              <p className="text-xl font-semibold font-mono tabular-nums text-[#1E293B]">
                {holdDisplay}s
              </p>
            </div>
            <div>
              <p className="text-xs text-[#64748B]">Completed Reps</p>
              <p className="text-xl font-semibold font-mono tabular-nums text-[#1E293B]">
                {repsCompleted} / {selectedRoutine.targetReps}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#64748B]">Tracking &amp; Pts</p>
              <p className="text-sm font-semibold font-mono tabular-nums text-[#1E293B] mt-1">
                {mode === "idle"
                  ? "—"
                  : `${trackingConfidence}% · ${visibleLandmarkCount}/33`}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#64748B]">Exercise Phase</p>
              <p className="text-sm font-semibold text-[#1E293B] mt-1 truncate">
                {exercisePhase}
              </p>
            </div>
            <div className="col-span-2 sm:col-span-1 flex sm:justify-end">
              <button
                type="button"
                disabled={mode === "idle" || analyzingSnapshot}
                onClick={() => void handleCaptureAnalyze()}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg text-xs font-medium bg-[#0F4C5C] text-white hover:bg-[#0B3A47] disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
              >
                {analyzingSnapshot ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ScanEye className="w-4 h-4" />
                )}
                {analyzingSnapshot ? "Analyzing..." : "Capture & Analyze"}
              </button>
            </div>
          </div>

          {/* Live Green / Amber / Coral / Insufficient Feedback Banner */}
          <div
            className={`mt-4 border rounded-lg px-4 py-3 space-y-1 ${feedbackBannerStyles[severity]}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold">{feedbackHeadline}</p>
              <span className="text-xs font-mono tabular-nums">
                {REGION_LABELS[visibleRegion]} · {visibleLandmarkCount}/33 pts
                {hasRequiredJoints ? " · Ready" : " · Adjust View"}
              </span>
            </div>
            <p className="text-xs leading-relaxed opacity-90">{feedbackDetail}</p>
            {outOfFrameWarning && outOfFrameWarning !== feedbackHeadline && (
              <p className="text-xs font-medium pt-1">{outOfFrameWarning}</p>
            )}
          </div>

          {/* Current Joint Angles Grid */}
          <div className="mt-4 pt-4 border-t border-[#E5E7EB]">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <p className="text-xs font-semibold text-[#1E293B]">
                Current Joint Angles (2D Camera Estimate)
              </p>
              <span className="text-[11px] text-[#64748B]">
                Angles display only when defining landmarks are reliably visible
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
              {[
                { label: "Spine Incl.", val: jointAngles.spineAngle },
                { label: "Shoulder Tilt", val: jointAngles.shoulderTilt },
                { label: "Shoulder", val: jointAngles.shoulderAngle },
                { label: "Elbow", val: jointAngles.elbowAngle },
                { label: "Hip", val: jointAngles.hipAngle },
                { label: "Knee", val: jointAngles.kneeFlexion },
                { label: "Neck Incl.", val: jointAngles.neckInclination },
              ].map((m) => (
                <div
                  key={m.label}
                  className="bg-[#FAF9F6] border border-[#E5E7EB] rounded-lg px-3 py-2"
                >
                  <p className="text-[11px] text-[#64748B] truncate">{m.label}</p>
                  <p
                    className={`text-sm font-mono tabular-nums mt-0.5 ${
                      m.val === null
                        ? "text-[#94A3B8]"
                        : "font-semibold text-[#1E293B]"
                    }`}
                  >
                    {formatDeg(m.val)}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* TRACKER Segment & Alignment Color Legend */}
          <div className="mt-3 pt-3 border-t border-[#E5E7EB] flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-[#475569]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#22C55E]" />
              Head/Face: Green
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#FACC15]" />
              Left Arm: Yellow
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#22D3EE]" />
              Right Arm: Cyan
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#14B8A6]" />
              Torso/Spine: Teal
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#EF4444]" />
              Left Leg: Red
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#3B82F6]" />
              Right Leg: Blue
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full border-2 border-[#F59E0B]" />
              Amber/Coral Ring: Adjust
            </span>
          </div>
        </div>

        {/* Downloadable PDF Session Report & Previous Session History */}
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E5E7EB]">
            <div>
              <p className="text-xs font-medium text-[#0F4C5C]">
                Clinical Session Summary · {selectedRoutine.title}
              </p>
              <h3 className="text-base font-semibold text-[#1E293B] mt-0.5">
                Physiotherapy Progress &amp; PDF Report
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleResetSessionCounter}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-[#E5E7EB] bg-[#FAF9F6] text-[#475569] hover:text-[#1E293B] transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Session
              </button>
              <button
                type="button"
                onClick={handleDownloadSessionReport}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[#0F4C5C] text-white hover:bg-[#0B3A47] transition-colors whitespace-nowrap shrink-0"
              >
                <FileDown className="w-4 h-4" />
                Download Session Report
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            <div className="md:col-span-5">
              <label
                htmlFor="participant-name-input"
                className="block text-xs font-medium text-[#475569] mb-1.5"
              >
                Participant Name (printed on PDF report)
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="participant-name-input"
                  type="text"
                  value={userName}
                  onChange={(e) => setUserName(e.target.value)}
                  placeholder="Enter your name (optional)"
                  className="w-full pl-9 pr-3 py-2 text-sm bg-[#FAF9F6] border border-[#E5E7EB] rounded-lg text-[#1E293B] placeholder-[#94A3B8] focus:outline-none focus:border-[#0F4C5C]"
                />
              </div>
            </div>

            <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="bg-[#FAF9F6] border border-[#E5E7EB] rounded-lg px-3 py-2">
                <p className="text-[11px] text-[#64748B]">Duration</p>
                <p className="text-sm font-semibold font-mono tabular-nums text-[#1E293B] mt-0.5">
                  {Math.floor(sessionDurationSec / 60)}m{" "}
                  {String(sessionDurationSec % 60).padStart(2, "0")}s
                </p>
              </div>
              <div className="bg-[#FAF9F6] border border-[#E5E7EB] rounded-lg px-3 py-2">
                <p className="text-[11px] text-[#64748B]">Avg Score</p>
                <p className="text-sm font-semibold font-mono tabular-nums text-[#0F4C5C] mt-0.5">
                  {avgScorePreview !== null
                    ? `${avgScorePreview}%`
                    : alignmentScore !== null
                    ? `${alignmentScore}%`
                    : "—"}
                </p>
              </div>
              <div className="bg-[#FAF9F6] border border-[#E5E7EB] rounded-lg px-3 py-2">
                <p className="text-[11px] text-[#64748B]">Best Score</p>
                <p className="text-sm font-semibold font-mono tabular-nums text-[#0F4C5C] mt-0.5">
                  {bestScorePreview !== null
                    ? `${bestScorePreview}%`
                    : alignmentScore !== null
                    ? `${alignmentScore}%`
                    : "—"}
                </p>
              </div>
              <div className="bg-[#FAF9F6] border border-[#E5E7EB] rounded-lg px-3 py-2">
                <p className="text-[11px] text-[#64748B]">Status</p>
                <p className="text-xs font-semibold text-[#1E293B] mt-1">
                  {repsCompleted >= selectedRoutine.targetReps
                    ? "Completed"
                    : "In Progress"}
                </p>
              </div>
            </div>
          </div>

          {reportNotice && (
            <div className="bg-[#E8F1EF] border border-[#B7D4CD] rounded-lg px-3.5 py-2 text-xs text-[#0F4C5C] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{reportNotice}</span>
            </div>
          )}

          {/* Collapsible Previous Session Reports */}
          <div className="pt-2 border-t border-[#E5E7EB]">
            <button
              type="button"
              onClick={() => setShowReportHistory((s) => !s)}
              className="w-full flex items-center justify-between text-xs font-semibold text-[#1E293B] hover:text-[#0F4C5C] transition-colors py-1"
            >
              <span className="inline-flex items-center gap-2">
                <History className="w-4 h-4 text-[#0F4C5C]" />
                Previous Session Reports ({savedReports.length})
              </span>
              {showReportHistory ? (
                <ChevronUp className="w-4 h-4 text-[#64748B]" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#64748B]" />
              )}
            </button>

            {showReportHistory && (
              <div className="mt-3 space-y-2">
                {savedReports.length === 0 ? (
                  <p className="text-xs text-[#64748B] py-2">
                    No saved reports yet. Click Download Session Report to generate and store your first session PDF.
                  </p>
                ) : (
                  savedReports.map((rep) => (
                    <div
                      key={rep.id}
                      className="flex flex-wrap items-center justify-between gap-3 bg-[#FAF9F6] border border-[#E5E7EB] rounded-lg px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#1E293B] truncate">
                          {rep.exerciseName} · {rep.stage}
                        </p>
                        <p className="text-[11px] text-[#64748B] mt-0.5">
                          {rep.userName} ·{" "}
                          {new Date(rep.sessionDateIso).toLocaleDateString("en-IN", {
                            dateStyle: "medium",
                          })}{" "}
                          · Reps {rep.completedReps}/{rep.targetReps} · Avg{" "}
                          {rep.averageAlignmentScore !== null
                            ? `${rep.averageAlignmentScore}%`
                            : "—"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => generateSessionPdf(rep)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-white border border-[#E5E7EB] text-[#0F4C5C] hover:bg-[#E8F1EF] transition-colors whitespace-nowrap shrink-0"
                      >
                        <FileDown className="w-3.5 h-3.5" />
                        Download PDF
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>

        {/* Gemini Multimodal Snapshot Form Check Result */}
        {(analyzingSnapshot || analysisResult || analysisError) && (
          <div className="bg-white border border-[#E5E7EB] rounded-xl p-5">
            <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#E5E7EB]">
              <div>
                <p className="text-xs font-medium text-[#0F4C5C]">
                  On-Demand Snapshot Assessment · {stage}
                </p>
                <h3 className="text-base font-semibold text-[#1E293B] mt-0.5">
                  Gemini Physiotherapy Form Review
                </h3>
              </div>
              {analysisResult && (
                <span
                  className={`text-xs font-semibold px-3 py-1 rounded-md border ${
                    analysisResult.alignmentGrade === "Optimal"
                      ? "bg-[#E8F1EF] text-[#0F4C5C] border-[#BBD6D0]"
                      : "bg-[#FDF3F1] text-[#C84B31] border-[#E9C5BD]"
                  }`}
                >
                  {analysisResult.alignmentGrade}
                </span>
              )}
            </div>

            {analyzingSnapshot && (
              <div className="py-8 flex items-center justify-center gap-3 text-sm text-[#475569]">
                <Loader2 className="w-5 h-5 animate-spin text-[#0F4C5C]" />
                Reviewing captured camera frame and visible joint telemetry...
              </div>
            )}

            {analysisError && (
              <div className="mt-4 bg-[#FDF3F1] border border-[#E9C5BD] rounded-lg p-3.5 text-sm text-[#8F2D18]">
                {analysisError}
              </div>
            )}

            {analysisResult && !analyzingSnapshot && (
              <div className="mt-4 grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
                {snapshotThumb && (
                  <div className="md:col-span-4">
                    <img
                      src={snapshotThumb}
                      alt="Captured posture snapshot for physiotherapy form review"
                      referrerPolicy="no-referrer"
                      className="w-full aspect-video object-contain bg-[#142126] rounded-lg border border-[#E5E7EB]"
                    />
                  </div>
                )}
                <div
                  className={`${
                    snapshotThumb ? "md:col-span-8" : "md:col-span-12"
                  } space-y-3`}
                >
                  <p className="text-sm text-[#1E293B] leading-relaxed">
                    {analysisResult.overallAssessment}
                  </p>

                  <div>
                    <p className="text-xs font-semibold text-[#64748B] mb-1.5">
                      Observed Alignment Findings
                    </p>
                    <ul className="space-y-1 text-sm text-[#334155]">
                      {analysisResult.keyObservations.map((obs, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <CheckCircle2 className="w-4 h-4 text-[#0F4C5C] shrink-0 mt-0.5" />
                          <span>{obs}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div className="bg-[#FAF9F6] border border-[#E5E7EB] rounded-lg p-3">
                      <p className="text-xs font-semibold text-[#0F4C5C]">
                        Exercise-Specific Adjustment
                      </p>
                      <p className="text-xs text-[#334155] mt-1 leading-relaxed">
                        {analysisResult.modificationTip}
                      </p>
                    </div>
                    <div className="bg-[#FAF9F6] border border-[#E5E7EB] rounded-lg p-3">
                      <p className="text-xs font-semibold text-[#0F4C5C]">
                        Breath Coordination
                      </p>
                      <p className="text-xs text-[#334155] mt-1 leading-relaxed">
                        {analysisResult.breathCue}
                      </p>
                    </div>
                  </div>

                  <div className="bg-[#FAF9F6] border border-[#E5E7EB] rounded-lg p-3 flex items-start gap-2">
                    <Info className="w-4 h-4 text-[#0F4C5C] shrink-0 mt-0.5" />
                    <p className="text-xs text-[#475569] leading-relaxed">
                      <strong className="font-semibold text-[#1E293B]">
                        Camera &amp; Framing Limitations:{" "}
                      </strong>
                      {analysisResult.limitations}
                    </p>
                  </div>

                  <div className="bg-[#FDF3F1] border border-[#E9C5BD] rounded-lg p-3 text-xs text-[#8F2D18]">
                    <strong className="font-semibold">Clinical Safety: </strong>
                    {analysisResult.safetyCheck}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
