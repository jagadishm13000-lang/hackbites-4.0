import type { NormalizedLandmark } from "@mediapipe/tasks-vision";
import type { PhysioRoutine, VoiceCueEvent } from "../data/routines";
import type {
  CameraFramingMode,
  ExercisePhase,
  FeedbackSeverity,
  JointAngles,
  VisibleBodyRegion,
} from "../types";

export const LANDMARK_NAMES: Record<number, string> = {
  0: "Nose",
  1: "Left Eye Inner",
  2: "Left Eye",
  3: "Left Eye Outer",
  4: "Right Eye Inner",
  5: "Right Eye",
  6: "Right Eye Outer",
  7: "Left Ear",
  8: "Right Ear",
  9: "Mouth Left",
  10: "Mouth Right",
  11: "Left Shoulder",
  12: "Right Shoulder",
  13: "Left Elbow",
  14: "Right Elbow",
  15: "Left Wrist",
  16: "Right Wrist",
  17: "Left Pinky",
  18: "Right Pinky",
  19: "Left Index",
  20: "Right Index",
  21: "Left Thumb",
  22: "Right Thumb",
  23: "Left Hip",
  24: "Right Hip",
  25: "Left Knee",
  26: "Right Knee",
  27: "Left Ankle",
  28: "Right Ankle",
  29: "Left Heel",
  30: "Right Heel",
  31: "Left Foot Index",
  32: "Right Foot Index",
};

// Complete anatomically accurate MediaPipe 33-point connections
export const FULL_POSE_CONNECTIONS: [number, number][] = [
  // Face & head
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 7],
  [0, 4],
  [4, 5],
  [5, 6],
  [6, 8],
  [9, 10],
  // Torso
  [11, 12],
  [11, 23],
  [12, 24],
  [23, 24],
  // Left arm & hand
  [11, 13],
  [13, 15],
  [15, 21],
  [15, 19],
  [15, 17],
  [17, 19],
  // Right arm & hand
  [12, 14],
  [14, 16],
  [16, 22],
  [16, 20],
  [16, 18],
  [18, 20],
  // Left leg & foot
  [23, 25],
  [25, 27],
  [27, 29],
  [27, 31],
  [29, 31],
  // Right leg & foot
  [24, 26],
  [26, 28],
  [28, 30],
  [28, 32],
  [30, 32],
];

export type JointVisualStatus = "tracked" | "good" | "correct" | "warn";

export interface PoseEvaluation {
  reliableMask: boolean[];
  visibleLandmarkNames: string[];
  missingLandmarkNames: string[];
  visibleRegion: VisibleBodyRegion;
  hasRequiredExerciseJoints: boolean;
  trackingConfidence: number;
  angles: JointAngles;
  alignmentScore: number | null;
  severity: FeedbackSeverity;
  feedbackHeadline: string;
  feedbackDetail: string;
  outOfFrameWarning: string | null;
  voiceEvent: VoiceCueEvent;
  jointStatus: Record<number, JointVisualStatus>;
  angleAnchors: {
    idx: number;
    label: string;
    status: JointVisualStatus;
  }[];
}

export interface ExerciseMachineState {
  phase: ExercisePhase;
  repsCompleted: number;
  holdElapsedSec: number;
  inActiveZoneSinceMs: number | null;
  lastRepAtMs: number;
  lastMovementAtMs: number;
  smoothedMetric: number | null;
}

export function createInitialMachineState(): ExerciseMachineState {
  return {
    phase: "Ready",
    repsCompleted: 0,
    holdElapsedSec: 0,
    inActiveZoneSinceMs: null,
    lastRepAtMs: 0,
    lastMovementAtMs: 0,
    smoothedMetric: null,
  };
}

export function isLandmarkReliable(lm: NormalizedLandmark | undefined): boolean {
  if (!lm) return false;
  const vis = lm.visibility ?? 1;
  // Note: some browser models omit presence or leave it undefined; treat undefined as 1
  const pres = (lm as NormalizedLandmark & { presence?: number }).presence ?? 1;
  if (vis < 0.52 || pres < 0.52) return false;
  if (lm.x < 0.015 || lm.x > 0.985 || lm.y < 0.015 || lm.y > 0.985) {
    return false;
  }
  return true;
}

export class LandmarkSmoother {
  private buffer: (NormalizedLandmark | null)[] = Array(33).fill(null);
  private angleBuffer: Record<string, number | null> = {};
  private readonly alpha = 0.42;
  private readonly angleAlpha = 0.35;

  reset() {
    this.buffer = Array(33).fill(null);
    this.angleBuffer = {};
  }

  smoothLandmarks(raw: NormalizedLandmark[]): {
    landmarks: NormalizedLandmark[];
    reliableMask: boolean[];
  } {
    const reliableMask: boolean[] = Array(33).fill(false);
    const smoothed: NormalizedLandmark[] = Array(33);

    for (let i = 0; i < 33; i++) {
      const pt = raw[i];
      if (!isLandmarkReliable(pt)) {
        this.buffer[i] = null;
        smoothed[i] = pt ?? { x: 0, y: 0, z: 0, visibility: 0 };
        reliableMask[i] = false;
        continue;
      }

      reliableMask[i] = true;
      const prev = this.buffer[i];
      if (!prev) {
        const copy = { ...pt };
        this.buffer[i] = copy;
        smoothed[i] = copy;
      } else {
        const next: NormalizedLandmark = {
          x: prev.x + this.alpha * (pt.x - prev.x),
          y: prev.y + this.alpha * (pt.y - prev.y),
          z: (prev.z ?? 0) + this.alpha * ((pt.z ?? 0) - (prev.z ?? 0)),
          visibility: pt.visibility,
        };
        this.buffer[i] = next;
        smoothed[i] = next;
      }
    }

    return { landmarks: smoothed, reliableMask };
  }

  smoothAngle(key: string, value: number | null): number | null {
    if (value === null) {
      this.angleBuffer[key] = null;
      return null;
    }
    const prev = this.angleBuffer[key];
    if (prev === null || prev === undefined) {
      this.angleBuffer[key] = value;
      return Math.round(value);
    }
    const next = prev + this.angleAlpha * (value - prev);
    this.angleBuffer[key] = next;
    return Math.round(next);
  }
}

function calcAngle3Pts(
  a: NormalizedLandmark,
  b: NormalizedLandmark,
  c: NormalizedLandmark
): number {
  const abX = a.x - b.x;
  const abY = a.y - b.y;
  const cbX = c.x - b.x;
  const cbY = c.y - b.y;
  const dot = abX * cbX + abY * cbY;
  const magAB = Math.hypot(abX, abY);
  const magCB = Math.hypot(cbX, cbY);
  if (magAB < 1e-5 || magCB < 1e-5) return 180;
  const cos = Math.max(-1, Math.min(1, dot / (magAB * magCB)));
  return (Math.acos(cos) * 180) / Math.PI;
}

// Inclination of segment a->b relative to vertical (0° = vertical upright, 90° = horizontal)
function calcTorsoAlignmentFromVertical(
  shoulder: NormalizedLandmark,
  hip: NormalizedLandmark
): number {
  const dx = shoulder.x - hip.x;
  const dy = hip.y - shoulder.y; // upright means shoulder.y < hip.y => dy > 0
  const angleFromVertical = Math.abs((Math.atan2(dx, dy) * 180) / Math.PI);
  // Map so 180° = upright vertical, 90° = horizontal tabletop
  return Math.max(45, Math.min(185, 180 - angleFromVertical));
}

function midpoint(a: NormalizedLandmark, b: NormalizedLandmark): NormalizedLandmark {
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
    z: ((a.z ?? 0) + (b.z ?? 0)) / 2,
    visibility: Math.min(a.visibility ?? 1, b.visibility ?? 1),
  };
}

function averageNullable(a: number | null, b: number | null): number | null {
  if (a !== null && b !== null) return (a + b) / 2;
  return a ?? b ?? null;
}

export function evaluatePoseStrict(
  rawLandmarks: NormalizedLandmark[] | null,
  routine: PhysioRoutine,
  framingMode: CameraFramingMode,
  smoother: LandmarkSmoother
): PoseEvaluation {
  const emptyAngles: JointAngles = {
    spineAngle: null,
    shoulderTilt: null,
    kneeFlexion: null,
    hipAngle: null,
    elbowAngle: null,
    shoulderAngle: null,
    neckInclination: null,
  };

  if (!rawLandmarks || rawLandmarks.length < 33) {
    smoother.reset();
    return {
      reliableMask: Array(33).fill(false),
      visibleLandmarkNames: [],
      missingLandmarkNames: Object.values(LANDMARK_NAMES),
      visibleRegion: "none",
      hasRequiredExerciseJoints: false,
      trackingConfidence: 0,
      angles: emptyAngles,
      alignmentScore: null,
      severity: "insufficient",
      feedbackHeadline:
        "Unable to assess accurately. Please reposition your camera.",
      feedbackDetail:
        "No body pose detected yet. Ensure even front lighting and step back so your target joints fit cleanly inside the frame.",
      outOfFrameWarning:
        "Some body parts are outside the camera frame. Please adjust your camera position.",
      voiceEvent: "trackingLost",
      jointStatus: {},
      angleAnchors: [],
    };
  }

  const { landmarks, reliableMask } = smoother.smoothLandmarks(rawLandmarks);

  const visibleLandmarkNames: string[] = [];
  const missingLandmarkNames: string[] = [];
  let visSum = 0;
  let reliableCount = 0;

  for (let i = 0; i < 33; i++) {
    if (reliableMask[i]) {
      reliableCount++;
      visSum += landmarks[i].visibility ?? 0.8;
      visibleLandmarkNames.push(LANDMARK_NAMES[i]);
    } else {
      missingLandmarkNames.push(LANDMARK_NAMES[i]);
    }
  }

  const has = (idx: number) => reliableMask[idx];

  // Region checks
  const leftArmVisible = has(11) && has(13) && has(15);
  const rightArmVisible = has(12) && has(14) && has(16);
  const anyArmVisible = leftArmVisible || rightArmVisible;
  const bothShoulders = has(11) && has(12);
  const anyShoulder = has(11) || has(12);
  const headVisible = has(0) || has(7) || has(8);
  const bothHips = has(23) && has(24);
  const anyHip = has(23) || has(24);
  const leftLegVisible = has(23) && has(25) && has(27);
  const rightLegVisible = has(24) && has(26) && has(28);
  const anyLegVisible = leftLegVisible || rightLegVisible;

  let visibleRegion: VisibleBodyRegion = "none";
  if (reliableCount < 3) {
    visibleRegion = "none";
  } else if (anyShoulder && anyHip && anyLegVisible) {
    visibleRegion = "full-body";
  } else if (!anyShoulder && anyHip && anyLegVisible) {
    visibleRegion = "lower-body";
  } else if (bothShoulders && !anyLegVisible && !anyHip) {
    visibleRegion = "upper-body";
  } else if (anyArmVisible && !bothShoulders && !anyHip && !anyLegVisible) {
    visibleRegion = "arm-only";
  } else {
    visibleRegion = "partial";
  }

  // Compute ONLY angles whose defining landmarks are genuinely reliable
  const rawLeftElbow =
    has(11) && has(13) && has(15)
      ? calcAngle3Pts(landmarks[11], landmarks[13], landmarks[15])
      : null;
  const rawRightElbow =
    has(12) && has(14) && has(16)
      ? calcAngle3Pts(landmarks[12], landmarks[14], landmarks[16])
      : null;
  const elbowAngle = smoother.smoothAngle(
    "elbow",
    averageNullable(rawLeftElbow, rawRightElbow)
  );

  const rawLeftShoulder =
    has(23) && has(11) && has(13)
      ? calcAngle3Pts(landmarks[23], landmarks[11], landmarks[13])
      : null;
  const rawRightShoulder =
    has(24) && has(12) && has(14)
      ? calcAngle3Pts(landmarks[24], landmarks[12], landmarks[14])
      : null;
  const shoulderAngle = smoother.smoothAngle(
    "shoulder",
    averageNullable(rawLeftShoulder, rawRightShoulder)
  );

  const rawLeftHip =
    has(11) && has(23) && has(25)
      ? calcAngle3Pts(landmarks[11], landmarks[23], landmarks[25])
      : null;
  const rawRightHip =
    has(12) && has(24) && has(26)
      ? calcAngle3Pts(landmarks[12], landmarks[24], landmarks[26])
      : null;
  const hipAngle = smoother.smoothAngle(
    "hip",
    averageNullable(rawLeftHip, rawRightHip)
  );

  const rawLeftKnee =
    has(23) && has(25) && has(27)
      ? calcAngle3Pts(landmarks[23], landmarks[25], landmarks[27])
      : null;
  const rawRightKnee =
    has(24) && has(26) && has(28)
      ? calcAngle3Pts(landmarks[24], landmarks[26], landmarks[28])
      : null;
  const kneeFlexion = smoother.smoothAngle(
    "knee",
    averageNullable(rawLeftKnee, rawRightKnee)
  );

  let rawShoulderTilt: number | null = null;
  if (bothShoulders) {
    const dx = landmarks[12].x - landmarks[11].x;
    const dy = landmarks[12].y - landmarks[11].y;
    const rawTilt = Math.abs((Math.atan2(dy, dx) * 180) / Math.PI);
    rawShoulderTilt = rawTilt > 90 ? Math.abs(180 - rawTilt) : rawTilt;
  }
  const shoulderTilt = smoother.smoothAngle("shoulderTilt", rawShoulderTilt);

  let rawSpine: number | null = null;
  if (bothShoulders && bothHips) {
    rawSpine = calcTorsoAlignmentFromVertical(
      midpoint(landmarks[11], landmarks[12]),
      midpoint(landmarks[23], landmarks[24])
    );
  } else if (has(11) && has(23)) {
    rawSpine = calcTorsoAlignmentFromVertical(landmarks[11], landmarks[23]);
  } else if (has(12) && has(24)) {
    rawSpine = calcTorsoAlignmentFromVertical(landmarks[12], landmarks[24]);
  }
  const spineAngle = smoother.smoothAngle("spine", rawSpine);

  let rawNeck: number | null = null;
  if (bothShoulders && has(0)) {
    const sm = midpoint(landmarks[11], landmarks[12]);
    const dx = landmarks[0].x - sm.x;
    const dy = sm.y - landmarks[0].y;
    rawNeck = Math.abs((Math.atan2(dx, dy) * 180) / Math.PI);
  }
  const neckInclination = smoother.smoothAngle("neck", rawNeck);

  const angles: JointAngles = {
    spineAngle,
    shoulderTilt,
    kneeFlexion,
    hipAngle,
    elbowAngle,
    shoulderAngle,
    neckInclination,
  };

  // Determine required joints based on routine + chosen framing mode
  let hasRequiredExerciseJoints = false;
  let missingRequirementNote = "";

  if (routine.id === "seated-neck") {
    hasRequiredExerciseJoints = bothShoulders && headVisible;
    if (!hasRequiredExerciseJoints) {
      missingRequirementNote =
        "Head/ears and both shoulders must be visible for Seated Shoulder & Neck Release.";
    }
  } else if (routine.id === "wall-squat") {
    if (framingMode === "lower-body") {
      hasRequiredExerciseJoints =
        (leftLegVisible || rightLegVisible) && anyHip;
      if (!hasRequiredExerciseJoints) {
        missingRequirementNote =
          "Hips, knees, and ankles must be visible for lower-body squat evaluation.";
      }
    } else if (framingMode === "upper-body") {
      hasRequiredExerciseJoints = false;
      missingRequirementNote =
        "Wall-Supported Squat requires Lower-Body or Full-Body view to evaluate knee and hip alignment.";
    } else {
      hasRequiredExerciseJoints =
        bothShoulders && bothHips && (leftLegVisible || rightLegVisible);
      if (!hasRequiredExerciseJoints) {
        missingRequirementNote =
          "Shoulders, hips, knees, and ankles are required in Full-Body view (or switch to Lower-Body view).";
      }
    }
  } else if (routine.id === "cat-cow") {
    const leftSideChain = has(11) && has(23) && has(25);
    const rightSideChain = has(12) && has(24) && has(26);
    hasRequiredExerciseJoints = leftSideChain || rightSideChain;
    if (!hasRequiredExerciseJoints) {
      missingRequirementNote =
        "Position the camera in side profile showing your shoulder, hip, and knee.";
    }
  } else {
    // pelvic-bridge or side-hip
    const leftChain = has(11) && has(23) && has(25) && has(27);
    const rightChain = has(12) && has(24) && has(26) && has(28);
    hasRequiredExerciseJoints = leftChain || rightChain;
    if (!hasRequiredExerciseJoints) {
      missingRequirementNote =
        "Position the camera in side view showing shoulder, hip, knee, and ankle.";
    }
  }

  // Tracking confidence (strictly separate from exercise alignment score)
  const avgVisibility = reliableCount > 0 ? visSum / reliableCount : 0;
  const coverageRatio =
    framingMode === "upper-body"
      ? Math.min(1, reliableCount / 14)
      : framingMode === "lower-body"
      ? Math.min(1, reliableCount / 10)
      : Math.min(1, reliableCount / 20);
  const trackingConfidence = Math.round(
    Math.min(99, (avgVisibility * 0.6 + coverageRatio * 0.4) * 100)
  );

  // Build baseline joint visual statuses (Deep Teal for tracked reliable joints)
  const jointStatus: Record<number, JointVisualStatus> = {};
  for (let i = 0; i < 33; i++) {
    if (reliableMask[i]) jointStatus[i] = "tracked";
  }

  // Build angle anchors ONLY for angles that actually exist
  const angleAnchors: PoseEvaluation["angleAnchors"] = [];
  const pushAnchor = (
    idx: number,
    label: string,
    status: JointVisualStatus = "tracked"
  ) => {
    if (has(idx)) {
      angleAnchors.push({ idx, label, status });
    }
  };

  // Handle insufficient tracking or partial visibility when required exercise joints are missing
  if (trackingConfidence < 48 || !hasRequiredExerciseJoints) {
    if (elbowAngle !== null) {
      const armIdx = has(13) ? 13 : 14;
      pushAnchor(armIdx, `Elbow ${elbowAngle}°`, "tracked");
    }
    if (kneeFlexion !== null) {
      const kneeIdx = has(25) ? 25 : 26;
      pushAnchor(kneeIdx, `Knee ${kneeFlexion}°`, "tracked");
    }
    if (shoulderTilt !== null) {
      pushAnchor(12, `Tilt ${shoulderTilt}°`, "tracked");
    }

    let detail = missingRequirementNote ||
      "Unable to assess accurately. Please reposition your camera.";
    if (visibleRegion === "arm-only" && elbowAngle !== null) {
      detail = `Visible arm tracked (Elbow ${elbowAngle}°). ${missingRequirementNote || "Some body parts are outside the camera frame."}`;
    } else if (visibleRegion === "upper-body" && shoulderTilt !== null) {
      detail = `Upper body tracked (Shoulder tilt ${shoulderTilt}°). ${missingRequirementNote}`;
    } else if (visibleRegion === "lower-body" && kneeFlexion !== null) {
      detail = `Lower body tracked (Knee ${kneeFlexion}°). ${missingRequirementNote}`;
    }

    return {
      reliableMask,
      visibleLandmarkNames,
      missingLandmarkNames,
      visibleRegion,
      hasRequiredExerciseJoints: false,
      trackingConfidence,
      angles,
      alignmentScore: null,
      severity: "insufficient",
      feedbackHeadline:
        trackingConfidence < 48
          ? "Unable to assess accurately. Please reposition your camera."
          : "Some body parts are outside the camera frame. Please adjust your camera position.",
      feedbackDetail: detail,
      outOfFrameWarning:
        "Some body parts are outside the camera frame. Please adjust your camera position.",
      voiceEvent:
        reliableCount < 4 ? "trackingLost" : "partialOutOfFrame",
      jointStatus,
      angleAnchors,
    };
  }

  // Exercise-specific alignment scoring (only evaluating joints relevant to selected routine!)
  const t = routine.poseTargets;
  let penalty = 0;
  let worstDeviation: "none" | "amber" | "coral" = "none";
  let voiceEvent: VoiceCueEvent = "excellent";
  let specificAdjustment = "";

  const markJoints = (indices: number[], status: JointVisualStatus) => {
    for (const id of indices) {
      if (has(id)) jointStatus[id] = status;
    }
  };

  const evaluateMetricRange = (
    val: number | null,
    min: number,
    max: number,
    jointIndices: number[],
    amberMsg: string,
    coralMsg: string,
    amberVoice: VoiceCueEvent
  ): JointVisualStatus => {
    if (val === null) return "tracked";
    if (val >= min && val <= max) {
      markJoints(jointIndices, "good");
      return "good";
    }
    const diff = val < min ? min - val : val - max;
    if (diff <= 14) {
      penalty += Math.min(22, diff * 1.4);
      markJoints(jointIndices, "correct");
      if (worstDeviation === "none") {
        worstDeviation = "amber";
        specificAdjustment = amberMsg;
        voiceEvent = amberVoice;
      }
      return "correct";
    }
    penalty += Math.min(40, 16 + diff * 1.2);
    markJoints(jointIndices, "warn");
    worstDeviation = "coral";
    specificAdjustment = coralMsg;
    voiceEvent = "coralReposition";
    return "warn";
  };

  if (routine.id === "cat-cow") {
    const spineSt = evaluateMetricRange(
      spineAngle,
      t.spineInclinationMin,
      t.spineInclinationMax,
      [11, 12, 23, 24],
      "Keep your back comfortable and lengthen smoothly between shoulder and hip.",
      "Pause and adjust your tabletop posture — avoid forcing an extreme spinal arch.",
      "adjustBack"
    );
    const hipSt = evaluateMetricRange(
      hipAngle,
      t.hipAngleMin,
      t.hipAngleMax,
      [23, 24],
      "Adjust your hip position slightly over your knees for balanced support.",
      "Reposition knees directly beneath your hips for comfortable pelvic support.",
      "adjustHip"
    );
    const kneeSt = evaluateMetricRange(
      kneeFlexion,
      t.kneeAngleMin,
      t.kneeAngleMax,
      [25, 26],
      "Soften knee bend near 90° over your cushioned mat.",
      "Pause and adjust your knee stance for comfortable weight distribution.",
      "adjustKnee"
    );

    if (spineAngle !== null)
      pushAnchor(has(12) ? 12 : 11, `Spine ${spineAngle}°`, spineSt);
    if (hipAngle !== null)
      pushAnchor(has(24) ? 24 : 23, `Hip ${hipAngle}°`, hipSt);
    if (kneeFlexion !== null)
      pushAnchor(has(26) ? 26 : 25, `Knee ${kneeFlexion}°`, kneeSt);
    if (elbowAngle !== null)
      pushAnchor(has(14) ? 14 : 13, `Elbow ${elbowAngle}°`, "tracked");
  } else if (routine.id === "wall-squat") {
    const kneeSt = evaluateMetricRange(
      kneeFlexion,
      t.kneeAngleMin,
      t.kneeAngleMax,
      [25, 26],
      "Please adjust your knee position slightly — stay in a comfortable shallow range.",
      "Pause and come up slightly to avoid deep knee strain.",
      "adjustKnee"
    );
    const hipSt = evaluateMetricRange(
      hipAngle,
      t.hipAngleMin,
      t.hipAngleMax,
      [23, 24],
      "Adjust your hip position slightly and glide smoothly down the wall.",
      "Pause and widen stance gently so hips feel supported.",
      "adjustHip"
    );

    if (framingMode === "full-body") {
      const spineSt = evaluateMetricRange(
        spineAngle,
        t.spineInclinationMin,
        t.spineInclinationMax,
        [11, 12, 23, 24],
        "Rest upper back lightly upright against the wall.",
        "Avoid leaning forward off the wall support.",
        "adjustBack"
      );
      let symSt: JointVisualStatus = "good";
      if (shoulderTilt !== null && shoulderTilt > t.shoulderSymmetryMaxTilt) {
        const diff = shoulderTilt - t.shoulderSymmetryMaxTilt;
        symSt = diff > 8 ? "warn" : "correct";
        penalty += Math.min(20, diff * 1.8);
        markJoints([11, 12], symSt);
        if (worstDeviation === "none") {
          worstDeviation = symSt === "warn" ? "coral" : "amber";
          specificAdjustment =
            "Keep your shoulders level and adjust gently.";
          voiceEvent = symSt === "warn" ? "coralReposition" : "adjustShoulder";
        }
      } else {
        markJoints([11, 12], "good");
      }
      if (spineAngle !== null) pushAnchor(12, `Spine ${spineAngle}°`, spineSt);
      if (shoulderTilt !== null)
        pushAnchor(11, `Tilt ${shoulderTilt}°`, symSt);
    }

    if (kneeFlexion !== null)
      pushAnchor(has(26) ? 26 : 25, `Knee ${kneeFlexion}°`, kneeSt);
    if (hipAngle !== null)
      pushAnchor(has(24) ? 24 : 23, `Hip ${hipAngle}°`, hipSt);
  } else if (routine.id === "seated-neck") {
    let symSt: JointVisualStatus = "good";
    if (shoulderTilt !== null) {
      if (shoulderTilt <= t.shoulderSymmetryMaxTilt) {
        markJoints([11, 12], "good");
      } else if (shoulderTilt <= t.shoulderSymmetryMaxTilt + 7) {
        symSt = "correct";
        penalty += (shoulderTilt - t.shoulderSymmetryMaxTilt) * 2.2;
        markJoints([11, 12], "correct");
        worstDeviation = "amber";
        specificAdjustment =
          "Keep your shoulders level so both shoulders rest relaxed.";
        voiceEvent = "adjustShoulder";
      } else {
        symSt = "warn";
        penalty += 28;
        markJoints([11, 12], "warn");
        worstDeviation = "coral";
        specificAdjustment =
          "Pause and reposition — relax the raised shoulder downward away from your ear.";
        voiceEvent = "coralReposition";
      }
    }

    let neckSt: JointVisualStatus = "good";
    if (neckInclination !== null && neckInclination > t.neckInclinationMax) {
      const diff = neckInclination - t.neckInclinationMax;
      neckSt = diff > 12 ? "warn" : "correct";
      penalty += Math.min(30, diff * 1.5);
      markJoints([0, 7, 8], neckSt);
      if (worstDeviation !== "coral") {
        worstDeviation = neckSt === "warn" ? "coral" : "amber";
        specificAdjustment =
          "Keep your neck stretch gentle and avoid forcing ear toward shoulder.";
        voiceEvent = neckSt === "warn" ? "coralReposition" : "adjustBack";
      }
    } else {
      markJoints([0, 7, 8], "good");
    }

    if (shoulderTilt !== null) pushAnchor(12, `Symmetry ${shoulderTilt}°`, symSt);
    if (neckInclination !== null)
      pushAnchor(0, `Neck ${neckInclination}°`, neckSt);
    if (spineAngle !== null) pushAnchor(11, `Torso ${spineAngle}°`, "tracked");
    if (elbowAngle !== null)
      pushAnchor(has(14) ? 14 : 13, `Elbow ${elbowAngle}°`, "tracked");
  } else {
    // pelvic-bridge and side-hip
    const hipSt = evaluateMetricRange(
      hipAngle,
      t.hipAngleMin,
      t.hipAngleMax,
      [23, 24],
      "Adjust your hip position slightly and keep pelvis balanced.",
      "Pause and lower slightly to keep lower back comfortable.",
      "adjustHip"
    );
    const kneeSt = evaluateMetricRange(
      kneeFlexion,
      t.kneeAngleMin,
      t.kneeAngleMax,
      [25, 26],
      "Please adjust your knee position slightly for balanced leg support.",
      "Pause and reposition knees comfortably.",
      "adjustKnee"
    );

    if (hipAngle !== null)
      pushAnchor(has(24) ? 24 : 23, `Hip ${hipAngle}°`, hipSt);
    if (kneeFlexion !== null)
      pushAnchor(has(26) ? 26 : 25, `Knee ${kneeFlexion}°`, kneeSt);
    if (spineAngle !== null)
      pushAnchor(has(12) ? 12 : 11, `Spine ${spineAngle}°`, "tracked");
  }

  // Factor tracking confidence gently into reliability without inflating scores
  const rawScore = Math.max(25, Math.min(99, Math.round(98 - penalty)));
  const severity: FeedbackSeverity =
    worstDeviation === "coral" || rawScore < 60
      ? "coral"
      : worstDeviation === "amber" || rawScore < 82
      ? "amber"
      : "green";

  let feedbackHeadline = "Excellent! Maintain this position.";
  let feedbackDetail =
    "Move slowly and maintain control. Target joints are aligned within safe range.";

  if (severity === "amber") {
    feedbackHeadline =
      specificAdjustment || "Keep your shoulders level and adjust gently.";
    feedbackDetail =
      "Your alignment is improving. Small refinements highlighted in amber — avoid forcing range.";
  } else if (severity === "coral") {
    feedbackHeadline =
      "Pause and reposition. Your current alignment needs attention.";
    feedbackDetail =
      specificAdjustment ||
      "Large joint deviation flagged in coral. Reset comfortably and prioritize steady breathing.";
  }

  const outOfFrameWarning =
    visibleRegion !== "full-body" && routine.preferredFraming === "full-body" && framingMode === "full-body"
      ? "Some body parts are outside the camera frame. Please adjust your camera position."
      : null;

  return {
    reliableMask,
    visibleLandmarkNames,
    missingLandmarkNames,
    visibleRegion,
    hasRequiredExerciseJoints: true,
    trackingConfidence,
    angles,
    alignmentScore: rawScore,
    severity,
    feedbackHeadline,
    feedbackDetail,
    outOfFrameWarning,
    voiceEvent,
    jointStatus,
    angleAnchors,
  };
}

// Smart Exercise Phase & Repetition State Machine
export function stepExerciseStateMachine(
  prev: ExerciseMachineState,
  evalRes: PoseEvaluation,
  routine: PhysioRoutine,
  nowMs: number,
  dtSec: number
): {
  next: ExerciseMachineState;
  justCompletedRep: boolean;
} {
  const next: ExerciseMachineState = { ...prev };
  let justCompletedRep = false;

  if (!evalRes.hasRequiredExerciseJoints || evalRes.alignmentScore === null) {
    next.phase = "Ready";
    next.inActiveZoneSinceMs = null;
    next.holdElapsedSec = 0;
    return { next, justCompletedRep: false };
  }

  // Pick axis value for cycle tracking
  const axis = routine.poseTargets.cycleAxis;
  const rawVal =
    axis === "spine"
      ? evalRes.angles.spineAngle
      : axis === "knee"
      ? evalRes.angles.kneeFlexion
      : axis === "hip"
      ? evalRes.angles.hipAngle
      : evalRes.angles.neckInclination;

  if (rawVal === null) {
    return { next, justCompletedRep: false };
  }

  next.smoothedMetric = rawVal;

  const val = rawVal;
  const { activeThreshold, returnThreshold, activeDirection } =
    routine.poseTargets;

  const isInActive =
    activeDirection === "below"
      ? val <= activeThreshold
      : val >= activeThreshold;
  const isReturned =
    activeDirection === "below"
      ? val >= returnThreshold
      : val <= returnThreshold;

  if (evalRes.severity === "coral") {
    next.phase = "Correcting position";
    next.inActiveZoneSinceMs = null;
    return { next, justCompletedRep: false };
  }

  // State transitions
  if (prev.phase === "Ready" || prev.phase === "Resting") {
    if (isInActive) {
      next.phase = "Starting movement";
      next.inActiveZoneSinceMs = nowMs;
      next.lastMovementAtMs = nowMs;
    } else if (prev.phase === "Resting" && nowMs - prev.lastRepAtMs > 2800) {
      next.phase = "Ready";
    }
  } else if (prev.phase === "Starting movement") {
    if (!isInActive && isReturned) {
      next.phase = "Ready";
      next.inActiveZoneSinceMs = null;
    } else if (
      isInActive &&
      prev.inActiveZoneSinceMs !== null &&
      nowMs - prev.inActiveZoneSinceMs >= 450
    ) {
      next.phase = "Holding";
      next.holdElapsedSec = 0.45;
    }
  } else if (prev.phase === "Holding") {
    if (evalRes.severity === "amber") {
      // Allow gentle hold accumulation while reminding user
      next.holdElapsedSec = prev.holdElapsedSec + dtSec * 0.7;
    } else {
      next.holdElapsedSec = prev.holdElapsedSec + dtSec;
    }

    if (isReturned) {
      // Returned early — check if held at least 1.0s for valid movement cycle
      if (
        prev.holdElapsedSec >= 1.0 &&
        nowMs - prev.lastRepAtMs > 1800
      ) {
        next.phase = "Repetition completed";
        next.repsCompleted = prev.repsCompleted + 1;
        next.lastRepAtMs = nowMs;
        next.holdElapsedSec = 0;
        next.inActiveZoneSinceMs = null;
        justCompletedRep = true;
      } else {
        next.phase = "Ready";
        next.holdElapsedSec = 0;
        next.inActiveZoneSinceMs = null;
      }
    } else if (next.holdElapsedSec >= routine.holdSeconds) {
      // Completed full hold duration — prompt return or credit cycle
      next.phase = "Returning";
    }
  } else if (prev.phase === "Returning") {
    if (isReturned && nowMs - prev.lastRepAtMs > 1800) {
      next.phase = "Repetition completed";
      next.repsCompleted = prev.repsCompleted + 1;
      next.lastRepAtMs = nowMs;
      next.holdElapsedSec = 0;
      next.inActiveZoneSinceMs = null;
      justCompletedRep = true;
    }
  } else if (prev.phase === "Repetition completed") {
    if (nowMs - prev.lastRepAtMs > 1200) {
      next.phase = "Resting";
    }
  } else if (prev.phase === "Correcting position") {
    if (isInActive) {
      next.phase = "Holding";
    } else {
      next.phase = "Ready";
    }
  }

  return { next, justCompletedRep };
}

const STATUS_COLORS: Record<
  JointVisualStatus,
  { line: string; fill: string; stroke: string }
> = {
  tracked: { line: "#14B8A6", fill: "#E8F1EF", stroke: "#0F4C5C" },
  good: { line: "#22C55E", fill: "#DCFCE7", stroke: "#15803D" },
  correct: { line: "#F59E0B", fill: "#FEF3C7", stroke: "#B45309" },
  warn: { line: "#C84B31", fill: "#FDF3F1", stroke: "#C84B31" },
};

// Anatomical segment colour palette matching the TRACKER specification:
// Head & face: Green | Left arm/shoulder: Yellow | Right arm/shoulder: Cyan
// Torso & spine: Teal | Left leg: Red | Right leg: Blue
function getLandmarkSegmentColor(idx: number): string {
  if (idx <= 10) return "#22C55E"; // Green (head & face)
  if (idx === 11 || idx === 13 || idx === 15 || idx === 17 || idx === 19 || idx === 21) {
    return "#FACC15"; // Yellow (left shoulder, arm & hand)
  }
  if (idx === 12 || idx === 14 || idx === 16 || idx === 18 || idx === 20 || idx === 22) {
    return "#22D3EE"; // Cyan (right shoulder, arm & hand)
  }
  if (idx === 23 || idx === 25 || idx === 27 || idx === 29 || idx === 31) {
    return "#EF4444"; // Red (left hip, leg & foot)
  }
  if (idx === 24 || idx === 26 || idx === 28 || idx === 30 || idx === 32) {
    return "#3B82F6"; // Blue (right hip, leg & foot)
  }
  return "#14B8A6"; // Teal fallback
}

function getConnectionSegmentColor(a: number, b: number): string {
  // Face & head
  if (a <= 10 && b <= 10) return "#22C55E";
  // Torso & pelvis connections
  if (
    (a === 11 && b === 23) ||
    (a === 12 && b === 24) ||
    (a === 23 && b === 24)
  ) {
    return "#14B8A6"; // Teal (torso & spine)
  }
  // Shoulder crossbar
  if (a === 11 && b === 12) return "#FACC15";
  // Left arm & hand
  if (
    [11, 13, 15, 17, 19, 21].includes(a) &&
    [11, 13, 15, 17, 19, 21].includes(b)
  ) {
    return "#FACC15"; // Yellow
  }
  // Right arm & hand
  if (
    [12, 14, 16, 18, 20, 22].includes(a) &&
    [12, 14, 16, 18, 20, 22].includes(b)
  ) {
    return "#22D3EE"; // Cyan
  }
  // Left leg & foot
  if (
    [23, 25, 27, 29, 31].includes(a) &&
    [23, 25, 27, 29, 31].includes(b)
  ) {
    return "#EF4444"; // Red
  }
  // Right leg & foot
  if (
    [24, 26, 28, 30, 32].includes(a) &&
    [24, 26, 28, 30, 32].includes(b)
  ) {
    return "#3B82F6"; // Blue
  }
  return "#14B8A6";
}

export function drawClinicalSkeleton(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  landmarks: NormalizedLandmark[],
  evaluation: PoseEvaluation,
  mirrorX: boolean,
  showAngleLabels: boolean,
  options?: { isDemo?: boolean }
) {
  const toX = (x: number) => (mirrorX ? (1 - x) * width : x * width);
  const toY = (y: number) => y * height;

  // Collect reliable pixel coordinates for person bounding box
  let minX = width;
  let minY = height;
  let maxX = 0;
  let maxY = 0;
  let reliablePoints = 0;

  for (let i = 0; i < 33; i++) {
    if (!evaluation.reliableMask[i]) continue;
    reliablePoints++;
    const px = toX(landmarks[i].x);
    const py = toY(landmarks[i].y);
    if (px < minX) minX = px;
    if (py < minY) minY = py;
    if (px > maxX) maxX = px;
    if (py > maxY) maxY = py;
  }

  // 1. Person Detection Bounding Box with corner brackets
  if (reliablePoints >= 2) {
    const padX = 22;
    const padY = 24;
    const bx = Math.max(8, minX - padX);
    const by = Math.max(8, minY - padY);
    const bw = Math.min(width - 8, maxX + padX) - bx;
    const bh = Math.min(height - 8, maxY + padY) - by;

    if (bw > 20 && bh > 20) {
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = "rgba(20, 184, 166, 0.55)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx, by, bw, bh);
      ctx.restore();

      // Solid corner brackets
      const arm = Math.min(18, bw * 0.2, bh * 0.2);
      ctx.strokeStyle = "#14B8A6";
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      // Top-left
      ctx.moveTo(bx, by + arm);
      ctx.lineTo(bx, by);
      ctx.lineTo(bx + arm, by);
      // Top-right
      ctx.moveTo(bx + bw - arm, by);
      ctx.lineTo(bx + bw, by);
      ctx.lineTo(bx + bw, by + arm);
      // Bottom-left
      ctx.moveTo(bx, by + bh - arm);
      ctx.lineTo(bx, by + bh);
      ctx.lineTo(bx + arm, by + bh);
      // Bottom-right
      ctx.moveTo(bx + bw - arm, by + bh);
      ctx.lineTo(bx + bw, by + bh);
      ctx.lineTo(bx + bw, by + bh - arm);
      ctx.stroke();

      // Top-left TRACKER badge attached to bounding box
      const badgeLabel = options?.isDemo
        ? `DEMO TRACKER · ${reliablePoints}/33 PTS`
        : `TRACKER · ${reliablePoints}/33 PTS · ${evaluation.trackingConfidence}%`;
      ctx.font = '600 10.5px "JetBrains Mono", monospace';
      const tw = ctx.measureText(badgeLabel).width;
      const tagY = Math.max(20, by - 4);
      ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
      ctx.beginPath();
      ctx.roundRect(bx, tagY - 15, tw + 12, 17, 4);
      ctx.fill();
      ctx.fillStyle = "#5EEAD4";
      ctx.fillText(badgeLabel, bx + 6, tagY - 3);
    }
  }

  // 2. Anatomical Spine Centerline (Shoulder midpoint -> Hip midpoint -> Head proxy) in Teal
  const hasShoulders = evaluation.reliableMask[11] && evaluation.reliableMask[12];
  const hasHips = evaluation.reliableMask[23] && evaluation.reliableMask[24];
  if (hasShoulders && hasHips) {
    const shMidX = (toX(landmarks[11].x) + toX(landmarks[12].x)) / 2;
    const shMidY = (toY(landmarks[11].y) + toY(landmarks[12].y)) / 2;
    const hipMidX = (toX(landmarks[23].x) + toX(landmarks[24].x)) / 2;
    const hipMidY = (toY(landmarks[23].y) + toY(landmarks[24].y)) / 2;

    ctx.save();
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(shMidX, shMidY);
    ctx.lineTo(hipMidX, hipMidY);
    ctx.strokeStyle = "#2DD4BF";
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.restore();

    if (evaluation.reliableMask[0]) {
      ctx.beginPath();
      ctx.moveTo(toX(landmarks[0].x), toY(landmarks[0].y));
      ctx.lineTo(shMidX, shMidY);
      ctx.strokeStyle = "rgba(34, 197, 94, 0.7)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  // 3. Draw ONLY anatomically connected segments whose both endpoints are reliable
  for (const [startIdx, endIdx] of FULL_POSE_CONNECTIONS) {
    if (!evaluation.reliableMask[startIdx] || !evaluation.reliableMask[endIdx]) {
      continue;
    }
    const a = landmarks[startIdx];
    const b = landmarks[endIdx];
    const ax = toX(a.x);
    const ay = toY(a.y);
    const bx = toX(b.x);
    const by = toY(b.y);

    const isFineFaceOrHand =
      startIdx <= 10 || endIdx <= 10 || (startIdx >= 17 && startIdx <= 22);

    // High-contrast dark outline behind colour bone for crisp visibility
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.strokeStyle = "rgba(15, 23, 42, 0.72)";
    ctx.lineWidth = isFineFaceOrHand ? 3.8 : 6.2;
    ctx.stroke();

    // Shoulder bar gradient Yellow -> Cyan; otherwise distinct segment colour
    if (startIdx === 11 && endIdx === 12) {
      const grad = ctx.createLinearGradient(ax, ay, bx, by);
      grad.addColorStop(0, "#FACC15");
      grad.addColorStop(1, "#22D3EE");
      ctx.strokeStyle = grad;
    } else {
      ctx.strokeStyle = getConnectionSegmentColor(startIdx, endIdx);
    }

    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.lineWidth = isFineFaceOrHand ? 2.2 : 3.6;
    ctx.stroke();
  }

  // 4. Coloured Circular Joint Nodes across all 33 reliably detected landmarks
  for (let idx = 0; idx < 33; idx++) {
    if (!evaluation.reliableMask[idx]) continue;
    const lm = landmarks[idx];
    const x = toX(lm.x);
    const y = toY(lm.y);
    const st = evaluation.jointStatus[idx] ?? "tracked";
    const segColor = getLandmarkSegmentColor(idx);
    const isMinor =
      (idx >= 1 && idx <= 6) ||
      idx === 9 ||
      idx === 10 ||
      (idx >= 17 && idx <= 22) ||
      (idx >= 29 && idx <= 32);

    // Deviation outer halo when alignment needs correction (Amber / Coral)
    if (!isMinor && (st === "correct" || st === "warn")) {
      ctx.beginPath();
      ctx.arc(x, y, 9.5, 0, Math.PI * 2);
      ctx.strokeStyle = st === "warn" ? "#C84B31" : "#F59E0B";
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }

    const radius = isMinor ? 3.6 : 5.6;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = segColor;
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = "#FFFFFF";
    ctx.stroke();
  }

  // 5. Left / Right Body Identification Tags (L / R)
  const sideTags: { idx: number; tag: string; color: string }[] = [
    { idx: 11, tag: "L", color: "#FACC15" },
    { idx: 12, tag: "R", color: "#22D3EE" },
    { idx: 23, tag: "L", color: "#EF4444" },
    { idx: 24, tag: "R", color: "#3B82F6" },
    { idx: 25, tag: "L", color: "#EF4444" },
    { idx: 26, tag: "R", color: "#3B82F6" },
  ];

  ctx.font = '700 10px "JetBrains Mono", monospace';
  for (const item of sideTags) {
    if (!evaluation.reliableMask[item.idx]) continue;
    const lm = landmarks[item.idx];
    const x = toX(lm.x) - (item.tag === "L" ? 16 : -9);
    const y = toY(lm.y) + 3;
    if (x < 6 || x > width - 16 || y < 12 || y > height - 6) continue;

    ctx.fillStyle = "rgba(15, 23, 42, 0.8)";
    ctx.beginPath();
    ctx.roundRect(x - 2, y - 9, 13, 12, 3);
    ctx.fill();
    ctx.fillStyle = item.color;
    ctx.fillText(item.tag, x + 1, y);
  }

  // 6. Optional Joint Labels & Angle Measurements (only when landmarks are reliable)
  if (showAngleLabels && evaluation.angleAnchors.length > 0) {
    ctx.font = '600 11px "JetBrains Mono", monospace';
    for (const anchor of evaluation.angleAnchors) {
      if (!evaluation.reliableMask[anchor.idx]) continue;
      const lm = landmarks[anchor.idx];
      const palette = STATUS_COLORS[anchor.status];
      const textWidth = ctx.measureText(anchor.label).width;
      const rawX = toX(lm.x) + 14;
      const rawY = toY(lm.y) - 10;
      const boxX = Math.min(width - textWidth - 18, Math.max(8, rawX));
      const boxY = Math.min(height - 20, Math.max(24, rawY));

      ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
      ctx.strokeStyle = palette.line;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(boxX - 6, boxY - 12, textWidth + 12, 18, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#F8FAFC";
      ctx.fillText(anchor.label, boxX, boxY);
    }
  }

  // 7. Top-Right Real-Time Landmark Visibility Indicator HUD
  const hudText = `VIS ${reliablePoints}/33 · CONF ${evaluation.trackingConfidence}%`;
  ctx.font = '600 10.5px "JetBrains Mono", monospace';
  const hudW = ctx.measureText(hudText).width + 14;
  const hudX = width - hudW - 10;
  const hudY = 10;
  ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
  ctx.strokeStyle = evaluation.hasRequiredExerciseJoints ? "#14B8A6" : "#F59E0B";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(hudX, hudY, hudW, 20, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = evaluation.hasRequiredExerciseJoints ? "#5EEAD4" : "#FDE68A";
  ctx.fillText(hudText, hudX + 7, hudY + 13.5);
}

function emptyLandmarks(): NormalizedLandmark[] {
  return Array.from({ length: 33 }, () => ({
    x: 0.5,
    y: 0.5,
    z: 0,
    visibility: 0,
  }));
}

// Complete 33-point demo generator for devices without a physical webcam
export function generateDemoLandmarks(
  poseType: PhysioRoutine["demoPoseType"],
  elapsedSec: number
): NormalizedLandmark[] {
  const lm = emptyLandmarks();
  const cycle = (Math.sin(elapsedSec * 1.1) + 1) / 2; // 0 -> 1 -> 0 smooth cycle
  const setPt = (idx: number, x: number, y: number) => {
    lm[idx] = { x, y, z: 0, visibility: 0.97 };
  };

  const populateFace = (noseX: number, noseY: number, scale = 1) => {
    setPt(0, noseX, noseY);
    setPt(1, noseX - 0.01 * scale, noseY - 0.01 * scale);
    setPt(2, noseX - 0.015 * scale, noseY - 0.01 * scale);
    setPt(3, noseX - 0.02 * scale, noseY - 0.01 * scale);
    setPt(4, noseX + 0.01 * scale, noseY - 0.01 * scale);
    setPt(5, noseX + 0.015 * scale, noseY - 0.01 * scale);
    setPt(6, noseX + 0.02 * scale, noseY - 0.01 * scale);
    setPt(7, noseX - 0.03 * scale, noseY);
    setPt(8, noseX + 0.03 * scale, noseY);
    setPt(9, noseX - 0.01 * scale, noseY + 0.015 * scale);
    setPt(10, noseX + 0.01 * scale, noseY + 0.015 * scale);
  };

  const populateHands = (
    lx: number,
    ly: number,
    rx: number,
    ry: number
  ) => {
    setPt(17, lx - 0.015, ly + 0.02);
    setPt(19, lx - 0.005, ly + 0.025);
    setPt(21, lx + 0.01, ly + 0.015);
    setPt(18, rx + 0.015, ry + 0.02);
    setPt(20, rx + 0.005, ry + 0.025);
    setPt(22, rx - 0.01, ry + 0.015);
  };

  if (poseType === "cat-cow") {
    const arc = (cycle - 0.5) * 0.06;
    populateFace(0.73, 0.4 + arc * 0.3, 0.65);
    setPt(11, 0.61, 0.45 + arc * 0.4);
    setPt(12, 0.61, 0.46 + arc * 0.4);
    setPt(13, 0.61, 0.61);
    setPt(14, 0.61, 0.62);
    setPt(15, 0.62, 0.76);
    setPt(16, 0.62, 0.77);
    populateHands(0.62, 0.76, 0.62, 0.77);
    setPt(23, 0.35, 0.45 - arc);
    setPt(24, 0.35, 0.46 - arc);
    setPt(25, 0.35, 0.74);
    setPt(26, 0.35, 0.75);
    setPt(27, 0.21, 0.76);
    setPt(28, 0.21, 0.77);
    setPt(29, 0.19, 0.77);
    setPt(30, 0.19, 0.78);
    setPt(31, 0.22, 0.79);
    setPt(32, 0.22, 0.8);
  } else if (poseType === "wall-squat") {
    const dip = cycle * 0.19;
    populateFace(0.5, 0.15 + dip * 0.85, 0.8);
    setPt(11, 0.43, 0.26 + dip * 0.85);
    setPt(12, 0.57, 0.26 + dip * 0.85);
    setPt(13, 0.4, 0.38 + dip * 0.75);
    setPt(14, 0.6, 0.38 + dip * 0.75);
    setPt(15, 0.43, 0.46 + dip * 0.7);
    setPt(16, 0.57, 0.46 + dip * 0.7);
    populateHands(0.43, 0.46 + dip * 0.7, 0.57, 0.46 + dip * 0.7);
    setPt(23, 0.44, 0.51 + dip);
    setPt(24, 0.56, 0.51 + dip);
    setPt(25, 0.41 - cycle * 0.03, 0.69 + dip * 0.35);
    setPt(26, 0.59 + cycle * 0.03, 0.69 + dip * 0.35);
    setPt(27, 0.4, 0.87);
    setPt(28, 0.6, 0.87);
    setPt(29, 0.39, 0.89);
    setPt(30, 0.61, 0.89);
    setPt(31, 0.37, 0.9);
    setPt(32, 0.63, 0.9);
  } else if (poseType === "seated-neck") {
    const tilt = cycle * 0.03;
    populateFace(0.5 + tilt, 0.22, 0.9);
    setPt(11, 0.42, 0.35);
    setPt(12, 0.58, 0.35);
    setPt(13, 0.39, 0.48);
    setPt(14, 0.61, 0.48);
    setPt(15, 0.44, 0.59);
    setPt(16, 0.56, 0.59);
    populateHands(0.44, 0.59, 0.56, 0.59);
    setPt(23, 0.45, 0.63);
    setPt(24, 0.55, 0.63);
    setPt(25, 0.36, 0.74);
    setPt(26, 0.64, 0.74);
    setPt(27, 0.49, 0.79);
    setPt(28, 0.51, 0.79);
    setPt(29, 0.49, 0.8);
    setPt(30, 0.51, 0.8);
    setPt(31, 0.48, 0.81);
    setPt(32, 0.52, 0.81);
  } else if (poseType === "pelvic-bridge") {
    const lift = cycle * 0.09;
    populateFace(0.21, 0.71, 0.6);
    setPt(11, 0.31, 0.75);
    setPt(12, 0.31, 0.76);
    setPt(13, 0.39, 0.77);
    setPt(14, 0.39, 0.78);
    setPt(15, 0.48, 0.78);
    setPt(16, 0.48, 0.79);
    populateHands(0.48, 0.78, 0.48, 0.79);
    setPt(23, 0.52, 0.74 - lift);
    setPt(24, 0.52, 0.75 - lift);
    setPt(25, 0.65, 0.53 - lift * 0.25);
    setPt(26, 0.65, 0.54 - lift * 0.25);
    setPt(27, 0.72, 0.77);
    setPt(28, 0.72, 0.78);
    setPt(29, 0.72, 0.79);
    setPt(30, 0.72, 0.8);
    setPt(31, 0.76, 0.79);
    setPt(32, 0.76, 0.8);
  } else {
    const legLift = cycle * 0.11;
    populateFace(0.2, 0.63, 0.6);
    setPt(11, 0.3, 0.63);
    setPt(12, 0.3, 0.68);
    setPt(13, 0.35, 0.72);
    setPt(14, 0.38, 0.68);
    setPt(15, 0.28, 0.74);
    setPt(16, 0.45, 0.66);
    populateHands(0.28, 0.74, 0.45, 0.66);
    setPt(23, 0.52, 0.65);
    setPt(24, 0.52, 0.69);
    setPt(25, 0.67, 0.62 - legLift * 0.6);
    setPt(26, 0.66, 0.72);
    setPt(27, 0.83, 0.6 - legLift);
    setPt(28, 0.81, 0.73);
    setPt(29, 0.84, 0.6 - legLift);
    setPt(30, 0.82, 0.74);
    setPt(31, 0.85, 0.57 - legLift);
    setPt(32, 0.83, 0.71);
  }

  return lm;
}

export function drawDemoSceneBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  poseType: PhysioRoutine["demoPoseType"],
  landmarks?: NormalizedLandmark[]
) {
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, "#17262B");
  grad.addColorStop(1, "#1F333A");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle calibration grid
  ctx.strokeStyle = "rgba(94, 234, 212, 0.06)";
  ctx.lineWidth = 1;
  for (let x = width * 0.1; x < width; x += width * 0.1) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = height * 0.15; y < height; y += height * 0.15) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  if (poseType === "wall-squat") {
    ctx.fillStyle = "rgba(232, 241, 239, 0.08)";
    ctx.fillRect(width * 0.28, height * 0.08, width * 0.44, height * 0.8);
    ctx.strokeStyle = "rgba(203, 213, 225, 0.18)";
    ctx.strokeRect(width * 0.28, height * 0.08, width * 0.44, height * 0.8);
  }

  // Exercise mat
  ctx.fillStyle = "rgba(45, 122, 110, 0.28)";
  ctx.strokeStyle = "rgba(94, 234, 212, 0.2)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(width * 0.14, height * 0.8, width * 0.72, height * 0.045, 8);
  ctx.fill();
  ctx.stroke();

  // Subtle anatomical silhouette underneath TRACKER landmarks
  if (landmarks && landmarks.length >= 33) {
    const px = (i: number) => landmarks[i].x * width;
    const py = (i: number) => landmarks[i].y * height;

    ctx.save();
    ctx.fillStyle = "rgba(226, 232, 240, 0.16)";
    ctx.strokeStyle = "rgba(226, 232, 240, 0.2)";
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Torso quad
    ctx.beginPath();
    ctx.moveTo(px(11), py(11));
    ctx.lineTo(px(12), py(12));
    ctx.lineTo(px(24), py(24));
    ctx.lineTo(px(23), py(23));
    ctx.closePath();
    ctx.fill();

    // Head circle
    const headR = Math.max(16, Math.hypot(px(7) - px(8), py(7) - py(8)) * 0.95);
    ctx.beginPath();
    ctx.arc(px(0), py(0), headR, 0, Math.PI * 2);
    ctx.fill();

    // Limbs capsule volume
    const limbPairs: [number, number, number][] = [
      [11, 13, 18],
      [13, 15, 14],
      [12, 14, 18],
      [14, 16, 14],
      [23, 25, 24],
      [25, 27, 18],
      [24, 26, 24],
      [26, 28, 18],
    ];
    for (const [a, b, lw] of limbPairs) {
      ctx.beginPath();
      ctx.moveTo(px(a), py(a));
      ctx.lineTo(px(b), py(b));
      ctx.lineWidth = lw;
      ctx.stroke();
    }
    ctx.restore();
  }
}

