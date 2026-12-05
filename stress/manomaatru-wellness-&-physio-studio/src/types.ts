export type MaternalStage =
  | "Trimester 1"
  | "Trimester 2"
  | "Trimester 3"
  | "Postpartum Recovery";

export type AppTab = "pose-coach" | "pelvic-breathwork";

export type VoiceLanguage = "en-IN" | "kn-IN" | "hi-IN";

export type CameraFramingMode = "full-body" | "upper-body" | "lower-body";

export type ExercisePhase =
  | "Ready"
  | "Starting movement"
  | "Correcting position"
  | "Holding"
  | "Returning"
  | "Repetition completed"
  | "Resting";

export type FeedbackSeverity = "green" | "amber" | "coral" | "insufficient";

export type VisibleBodyRegion =
  | "none"
  | "arm-only"
  | "upper-body"
  | "lower-body"
  | "partial"
  | "full-body";

export interface TrackedAngles {
  shoulderAngle: number | null;
  elbowAngle: number | null;
  hipAngle: number | null;
  kneeAngle: number | null;
  spineInclination: number | null;
  shoulderSymmetry: number | null;
  neckInclination: number | null;
}

export interface JointAngles {
  spineAngle: number | null;
  shoulderTilt: number | null;
  kneeFlexion: number | null;
  hipAngle: number | null;
  elbowAngle: number | null;
  shoulderAngle: number | null;
  neckInclination: number | null;
}

export interface PostureAnalysisResult {
  alignmentGrade: string;
  overallAssessment: string;
  keyObservations: string[];
  modificationTip: string;
  breathCue: string;
  limitations: string;
  safetyCheck: string;
}

export interface SessionReportData {
  id: string;
  userName: string;
  exerciseName: string;
  sanskritName: string;
  stage: MaternalStage;
  sessionDateIso: string;
  durationSeconds: number;
  completedReps: number;
  targetReps: number;
  averageAlignmentScore: number | null;
  bestAlignmentScore: number | null;
  jointAngles: JointAngles;
  correctionFeedback: string[];
  completionStatus: "Completed" | "In Progress";
  improvementObservation: string;
  safetyNotes: string;
  snapshotDataUrl?: string | null;
}

