import type {
  CameraFramingMode,
  MaternalStage,
  VoiceLanguage,
} from "../types";

export interface ExercisePoseTargets {
  // Primary biomechanical targets
  spineInclinationMin: number;
  spineInclinationMax: number;
  hipAngleMin: number;
  hipAngleMax: number;
  kneeAngleMin: number;
  kneeAngleMax: number;
  shoulderSymmetryMaxTilt: number;
  neckInclinationMax: number;
  elbowAngleMin: number;
  elbowAngleMax: number;
  // Cycle detection thresholds
  cycleAxis: "spine" | "knee" | "hip" | "neck";
  activeThreshold: number;
  returnThreshold: number;
  activeDirection: "below" | "above";
}

export interface PhysioRoutine {
  id: string;
  title: string;
  sanskritName: string;
  targetArea: string;
  holdSeconds: number;
  targetReps: number;
  benefit: string;
  preferredFraming: CameraFramingMode;
  expectedVisibilityLabel: string;
  relevantMetrics: (
    | "spineInclination"
    | "shoulderSymmetry"
    | "shoulderAngle"
    | "elbowAngle"
    | "hipAngle"
    | "kneeAngle"
    | "neckInclination"
  )[];
  checkpoints: string[];
  poseTargets: ExercisePoseTargets;
  stageNotes: Record<MaternalStage, string>;
  safetyWarning: string;
  demoPoseType:
    | "cat-cow"
    | "wall-squat"
    | "seated-neck"
    | "pelvic-bridge"
    | "side-hip";
}

export const PHYSIO_ROUTINES: PhysioRoutine[] = [
  {
    id: "cat-cow",
    title: "Cat-Cow Pelvic Tilt",
    sanskritName: "Marjaryasana-Bitilasana",
    targetArea: "Lumbar & Pelvis",
    holdSeconds: 12,
    targetReps: 6,
    benefit: "Relieves lower back pain, lumbar strain, and pelvic tension.",
    preferredFraming: "full-body",
    expectedVisibilityLabel:
      "Side profile showing shoulders, elbows/wrists, hips, and knees",
    relevantMetrics: [
      "spineInclination",
      "hipAngle",
      "kneeAngle",
      "shoulderAngle",
      "elbowAngle",
    ],
    checkpoints: [
      "Place wrists directly beneath shoulders and knees under hips.",
      "Keep elbows soft and avoid sinking deeply into the lower back.",
      "Inhale to lengthen chest forward; exhale to gently round tailbone under.",
    ],
    poseTargets: {
      spineInclinationMin: 55,
      spineInclinationMax: 120,
      hipAngleMin: 70,
      hipAngleMax: 128,
      kneeAngleMin: 70,
      kneeAngleMax: 120,
      shoulderSymmetryMaxTilt: 15,
      neckInclinationMax: 35,
      elbowAngleMin: 145,
      elbowAngleMax: 185,
      cycleAxis: "spine",
      activeThreshold: 93,
      returnThreshold: 84,
      activeDirection: "above",
    },
    stageNotes: {
      "Trimester 1":
        "Focus on smooth breath synchronization to ease early fatigue.",
      "Trimester 2":
        "Keep the belly gently hugged upward toward the spine during Cow phase.",
      "Trimester 3":
        "Widen knees slightly to make room for the abdomen; move in a smaller, comfortable range.",
      "Postpartum Recovery":
        "Exhale softly while drawing the lower belly inward to reconnect deep core muscles.",
    },
    safetyWarning:
      "Stop if you experience wrist pain (use forearm fists or a folded mat), dizziness, or sharp pelvic pressure.",
    demoPoseType: "cat-cow",
  },
  {
    id: "wall-squat",
    title: "Wall-Supported Squat / Goddess Pose",
    sanskritName: "Utkata Konasana",
    targetArea: "Pelvic Floor & Hips",
    holdSeconds: 15,
    targetReps: 5,
    benefit:
      "Strengthens pelvic floor, glutes, and hip stabilizers for birth readiness.",
    preferredFraming: "full-body",
    expectedVisibilityLabel:
      "Front or 3/4 view showing shoulders, hips, knees, and ankles",
    relevantMetrics: [
      "kneeAngle",
      "hipAngle",
      "spineInclination",
      "shoulderSymmetry",
    ],
    checkpoints: [
      "Stand with mid-back and shoulder blades resting against a flat wall.",
      "Turn toes slightly outward and align knees directly over second toes.",
      "Lower only to a comfortable depth without knee strain or breath-holding.",
    ],
    poseTargets: {
      spineInclinationMin: 152,
      spineInclinationMax: 185,
      hipAngleMin: 85,
      hipAngleMax: 182,
      kneeAngleMin: 88,
      kneeAngleMax: 182,
      shoulderSymmetryMaxTilt: 9,
      neckInclinationMax: 20,
      elbowAngleMin: 60,
      elbowAngleMax: 185,
      cycleAxis: "knee",
      activeThreshold: 145,
      returnThreshold: 156,
      activeDirection: "below",
    },
    stageNotes: {
      "Trimester 1":
        "Build steady leg endurance while maintaining upright thoracic posture.",
      "Trimester 2":
        "Relax pelvic floor fully at the bottom of each exhale before standing.",
      "Trimester 3":
        "Use wall support throughout; avoid deep squats if feeling downward pelvic heaviness or breech precaution.",
      "Postpartum Recovery":
        "Keep squat shallow until cleared at 6 weeks; exhale gently as you press through heels.",
    },
    safetyWarning:
      "Avoid deep squats if diagnosed with placenta previa, cervical insufficiency, or pubic symphysis pain.",
    demoPoseType: "wall-squat",
  },
  {
    id: "seated-neck",
    title: "Seated Shoulder & Neck Release",
    sanskritName: "Skandha Chakra",
    targetArea: "Cervical & Upper Back",
    holdSeconds: 12,
    targetReps: 5,
    benefit:
      "Eases breastfeeding, baby-carrying, and pregnancy upper-back tension.",
    preferredFraming: "upper-body",
    expectedVisibilityLabel:
      "Upper-body view showing head/ears, shoulders, elbows, and wrists",
    relevantMetrics: [
      "shoulderSymmetry",
      "neckInclination",
      "spineInclination",
      "shoulderAngle",
      "elbowAngle",
    ],
    checkpoints: [
      "Sit tall on a chair or bolster with ears stacked evenly above shoulders.",
      "Draw shoulder blades gently downward away from the ears.",
      "Roll shoulders smoothly and tilt ear toward shoulder without lifting the opposite arm.",
    ],
    poseTargets: {
      spineInclinationMin: 158,
      spineInclinationMax: 185,
      hipAngleMin: 75,
      hipAngleMax: 120,
      kneeAngleMin: 70,
      kneeAngleMax: 125,
      shoulderSymmetryMaxTilt: 8,
      neckInclinationMax: 28,
      elbowAngleMin: 60,
      elbowAngleMax: 180,
      cycleAxis: "neck",
      activeThreshold: 9,
      returnThreshold: 5,
      activeDirection: "above",
    },
    stageNotes: {
      "Trimester 1":
        "Gentle movement relieves tension headaches without aggravating nausea.",
      "Trimester 2":
        "Counteracts forward ribcage shift as posture center of gravity moves.",
      "Trimester 3":
        "Sit on a firm chair with feet flat to keep pelvic pressure balanced.",
      "Postpartum Recovery":
        "Ideal after every feeding session to release rounded thoracic shoulders.",
    },
    safetyWarning:
      "Stop immediately if neck rotation triggers dizziness, tingling in fingers, or blurred vision.",
    demoPoseType: "seated-neck",
  },
  {
    id: "pelvic-bridge",
    title: "Postpartum Gentle Pelvic Bridge",
    sanskritName: "Setu Bandhasana",
    targetArea: "Pelvic Floor & Glutes",
    holdSeconds: 10,
    targetReps: 6,
    benefit:
      "Rehabilitates pelvic floor, gluteus maximus, and lower core stability.",
    preferredFraming: "full-body",
    expectedVisibilityLabel:
      "Side profile on mat showing shoulders, hips, knees, and ankles",
    relevantMetrics: [
      "hipAngle",
      "kneeAngle",
      "spineInclination",
      "shoulderSymmetry",
    ],
    checkpoints: [
      "Lie with knees bent, feet hip-width apart and grounded flat.",
      "Exhale, gently lift the pelvic floor, and press through heels to raise hips slightly.",
      "Keep ribcage relaxed and avoid flaring ribs or squeezing glutes forcefully.",
    ],
    poseTargets: {
      spineInclinationMin: 55,
      spineInclinationMax: 125,
      hipAngleMin: 120,
      hipAngleMax: 182,
      kneeAngleMin: 52,
      kneeAngleMax: 118,
      shoulderSymmetryMaxTilt: 14,
      neckInclinationMax: 25,
      elbowAngleMin: 120,
      elbowAngleMax: 185,
      cycleAxis: "hip",
      activeThreshold: 148,
      returnThreshold: 138,
      activeDirection: "above",
    },
    stageNotes: {
      "Trimester 1": "Keep lifts low and brief; avoid holding breath.",
      "Trimester 2":
        "Limit flat supine time under 2 minutes; place a slight wedge under upper back if needed.",
      "Trimester 3":
        "Avoid flat supine lying in Trimester 3 — switch to Wall Squat or Cat-Cow, or use a 30-degree bolster.",
      "Postpartum Recovery":
        "Primary rehabilitation move once C-section incision or perineal healing is cleared by your doctor.",
    },
    safetyWarning:
      "Do not lie flat on your back after 20 weeks if lightheaded; pause postpartum if you notice abdominal doming or incision pull.",
    demoPoseType: "pelvic-bridge",
  },
  {
    id: "side-hip",
    title: "Prenatal Side-Lying Hip Abduction",
    sanskritName: "Anantasana Prep",
    targetArea: "Sciatica & Pelvic Girdle",
    holdSeconds: 12,
    targetReps: 8,
    benefit:
      "Stabilizes sacroiliac joint and eases sciatica and lateral hip discomfort.",
    preferredFraming: "full-body",
    expectedVisibilityLabel:
      "Side view on mat showing shoulder, stacked hips, knees, and ankles",
    relevantMetrics: [
      "hipAngle",
      "kneeAngle",
      "spineInclination",
    ],
    checkpoints: [
      "Lie on your left side with a pillow supporting your head and stacked hips.",
      "Bend the bottom knee slightly for stability and align top leg with spine.",
      "Exhale and lift the top leg 15–20 cm without rolling hips backward.",
    ],
    poseTargets: {
      spineInclinationMin: 65,
      spineInclinationMax: 120,
      hipAngleMin: 132,
      hipAngleMax: 178,
      kneeAngleMin: 135,
      kneeAngleMax: 182,
      shoulderSymmetryMaxTilt: 20,
      neckInclinationMax: 28,
      elbowAngleMin: 60,
      elbowAngleMax: 185,
      cycleAxis: "hip",
      activeThreshold: 159,
      returnThreshold: 164,
      activeDirection: "below",
    },
    stageNotes: {
      "Trimester 1":
        "Builds hip abductor support early before relaxin increases joint laxity.",
      "Trimester 2":
        "Place a folded towel under the waist to keep the lumbar spine neutral.",
      "Trimester 3":
        "Left-side lying maximizes uteroplacental blood flow and relieves sciatic nerve compression.",
      "Postpartum Recovery":
        "Restores lateral hip strength safely without stressing healing pelvic tissues.",
    },
    safetyWarning:
      "Stop if you feel sharp groin/pubic bone pain (symphysis pubis dysfunction) or radiating leg numbness.",
    demoPoseType: "side-hip",
  },
];

export type VoiceCueEvent =
  | "starting"
  | "excellent"
  | "shoulderGood"
  | "moveSlowly"
  | "breathe"
  | "maintainBalance"
  | "slowlyIntoPosition"
  | "returnToStart"
  | "adjustKnee"
  | "adjustShoulder"
  | "adjustHip"
  | "adjustBack"
  | "coralReposition"
  | "resting"
  | "trackingLost"
  | "partialOutOfFrame"
  | "repDone";

export interface VoiceScriptPack {
  label: string;
  nativeLabel: string;
  starting: string;
  excellent: string;
  shoulderGood: string;
  moveSlowly: string;
  breathe: string;
  maintainBalance: string;
  slowlyIntoPosition: string;
  returnToStart: string;
  adjustKnee: string;
  adjustShoulder: string;
  adjustHip: string;
  adjustBack: string;
  coralReposition: string;
  resting: string;
  trackingLost: string;
  partialOutOfFrame: string;
  repDone: (count: number) => string;
}

export const VOICE_COACH_SCRIPTS: Record<VoiceLanguage, VoiceScriptPack> = {
  "en-IN": {
    label: "English",
    nativeLabel: "English",
    starting: "Let's begin. Position yourself comfortably.",
    excellent: "Excellent, your alignment looks good.",
    shoulderGood: "Keep your shoulders relaxed.",
    moveSlowly: "Move slowly and maintain control.",
    breathe: "Take a normal, relaxed breath.",
    maintainBalance: "Maintain your balance.",
    slowlyIntoPosition: "Slowly move into the position.",
    returnToStart: "Relax and return to your starting position.",
    adjustKnee: "Please adjust your knee position slightly.",
    adjustShoulder: "Good progress. Adjust your shoulder position slightly.",
    adjustHip: "Adjust your hip position slightly.",
    adjustBack: "Keep your back comfortable and avoid forcing the movement.",
    coralReposition:
      "Pause and reposition. Your current alignment needs attention.",
    resting: "Take a short rest before the next repetition.",
    trackingLost:
      "I cannot see your full exercise position. Please adjust your camera.",
    partialOutOfFrame:
      "Some body parts are outside the camera frame. Please adjust your camera position.",
    repDone: (count) =>
      `Great work! Repetition ${count} completed.`,
  },
  "kn-IN": {
    label: "Kannada",
    nativeLabel: "ಕನ್ನಡ",
    starting: "ಪ್ರಾರಂಭಿಸೋಣ. ಆರಾಮವಾಗಿ ನಿಮ್ಮ ಭಂಗಿಯಲ್ಲಿ ಸ್ಥಿರವಾಗಿರಿ.",
    excellent: "ಅತ್ಯುತ್ತಮ, ನಿಮ್ಮ ಭಂಗಿ ಸರಿಯಾಗಿ ಕಾಣುತ್ತಿದೆ.",
    shoulderGood: "ನಿಮ್ಮ ಭುಜಗಳನ್ನು ಸಡಿಲವಾಗಿ ಮತ್ತು ಸಮತಟ್ಟಾಗಿ ಇರಿಸಿ.",
    moveSlowly: "ನಿಧಾನವಾಗಿ ಚಲಿಸಿ ಮತ್ತು ನಿಯಂತ್ರಣವನ್ನು ಕಾಪಾಡಿ.",
    breathe: "ಸಹಜವಾಗಿ ಮತ್ತು ಶಾಂತವಾಗಿ ಉಸಿರಾಡಿ.",
    maintainBalance: "ನಿಮ್ಮ ಸಮತೋಲನವನ್ನು ಕಾಯ್ದುಕೊಳ್ಳಿ.",
    slowlyIntoPosition: "ನಿಧಾನವಾಗಿ ವ್ಯಾಯಾಮದ ಭಂಗಿಗೆ ಬನ್ನಿ.",
    returnToStart: "ವಿಶ್ರಾಂತಿ ಪಡೆಯಿರಿ ಮತ್ತು ಆರಂಭಿಕ ಭಂಗಿಗೆ ಹಿಂತಿರುಗಿ.",
    adjustKnee: "ದಯವಿಟ್ಟು ನಿಮ್ಮ ಮೊಣಕಾಲಿನ ಸ್ಥಾನವನ್ನು ಸ್ವಲ್ಪ ಸರಿಪಡಿಸಿ.",
    adjustShoulder: "ಉತ್ತಮ ಪ್ರಗತಿ. ನಿಮ್ಮ ಭುಜದ ಸ್ಥಾನವನ್ನು ಸ್ವಲ್ಪ ಸರಿಪಡಿಸಿ.",
    adjustHip: "ನಿಮ್ಮ ಸೊಂಟದ ಸ್ಥಾನವನ್ನು ಸ್ವಲ್ಪ ಸರಿಪಡಿಸಿ.",
    adjustBack: "ಬೆನ್ನನ್ನು ಆರಾಮವಾಗಿ ಇರಿಸಿ, ಬಲವಂತವಾಗಿ ಬಾಗಿಸಬೇಡಿ.",
    coralReposition:
      "ಸ್ವಲ್ಪ ನಿಲ್ಲಿಸಿ ಮತ್ತು ಭಂಗಿಯನ್ನು ಸರಿಪಡಿಸಿ. ಗಮನ ಅಗತ್ಯವಿದೆ.",
    resting: "ಮುಂದಿನ ಆವರ್ತನದ ಮೊದಲು ಸ್ವಲ್ಪ ವಿಶ್ರಾಂತಿ ಪಡೆಯಿರಿ.",
    trackingLost:
      "ನಿಮ್ಮ ಸಂಪೂರ್ಣ ವ್ಯಾಯಾಮದ ಭಂಗಿ ಕಾಣಿಸುತ್ತಿಲ್ಲ. ದಯವಿಟ್ಟು ಕ್ಯಾಮೆರಾ ಸರಿಪಡಿಸಿ.",
    partialOutOfFrame:
      "ಕೆಲವು ದೇಹದ ಭಾಗಗಳು ಕ್ಯಾಮೆರಾ ಚೌಕಟ್ಟಿನ ಹೊರಗಿವೆ. ದಯವಿಟ್ಟು ಕ್ಯಾಮೆರಾ ಸ್ಥಾನವನ್ನು ಸರಿಪಡಿಸಿ.",
    repDone: (count) =>
      `ಅದ್ಭುತ! ${count} ನೇ ಆವರ್ತನ ಪೂರ್ಣಗೊಂಡಿದೆ.`,
  },
  "hi-IN": {
    label: "Hindi",
    nativeLabel: "हिंदी",
    starting: "आइए शुरू करें। आराम से अपनी स्थिति बनाएं।",
    excellent: "बहुत बढ़िया, आपका संरेखण अच्छा दिख रहा है।",
    shoulderGood: "अपने कंधों को ढीला और आरामदायक रखें।",
    moveSlowly: "धीरे-धीरे हिलें और नियंत्रण बनाए रखें।",
    breathe: "सामान्य और आरामदायक सांस लें।",
    maintainBalance: "अपना संतुलन बनाए रखें।",
    slowlyIntoPosition: "धीरे से अभ्यास की स्थिति में आएं।",
    returnToStart: "आराम करें और अपनी शुरुआती स्थिति में लौट आएं।",
    adjustKnee: "कृपया अपने घुटने की स्थिति को थोड़ा ठीक करें।",
    adjustShoulder: "अच्छी प्रगति। अपने कंधे की स्थिति को थोड़ा ठीक करें।",
    adjustHip: "अपने कूल्हे की स्थिति को थोड़ा समायोजित करें।",
    adjustBack: "अपनी पीठ को आरामदायक रखें और शरीर पर जोर न डालें।",
    coralReposition:
      "रुकें और स्थिति को फिर से ठीक करें। वर्तमान मुद्रा पर ध्यान दें।",
    resting: "अगले अभ्यास से पहले थोड़ा विश्राम लें।",
    trackingLost:
      "मुझे आपकी पूरी व्यायाम स्थिति दिखाई नहीं दे रही है। कृपया कैमरा समायोजित करें।",
    partialOutOfFrame:
      "शरीर के कुछ हिस्से कैमरा फ्रेम से बाहर हैं। कृपया कैमरे की स्थिति ठीक करें।",
    repDone: (count) =>
      `शाबाश! आपका ${count} वां अभ्यास पूरा हुआ।`,
  },
};

export interface PainProtocol {
  id: string;
  title: string;
  subtitle: string;
  imagePath: string;
  imageAlt: string;
  duration: string;
  steps: string[];
  redFlagWarning: string;
}

export const PAIN_PROTOCOLS: PainProtocol[] = [
  {
    id: "lower-back",
    title: "Lower Back Pain Relief",
    subtitle: "Lumbar decompression & pelvic tilt sequence",
    imagePath: "/src/assets/images/cat_cow_pelvic_tilt_1796474166369.jpg",
    imageAlt: "Prenatal Cat-Cow pelvic tilt posture illustration",
    duration: "5 mins · Twice daily",
    steps: [
      "Come onto hands and knees over a cushioned mat, keeping wrists aligned under shoulders.",
      "Exhale slowly while tucking the tailbone gently under to flatten the lower lumbar arch.",
      "Inhale back to a neutral tabletop—avoid dropping the belly deeply into a sharp swayback.",
      "Repeat 8 slow cycles, finishing with 30 seconds of wide-knee supported rest.",
    ],
    redFlagWarning:
      "Stop immediately if you feel rhythmic cramping, fluid leakage, vaginal bleeding, or numbness down either leg.",
  },
  {
    id: "sciatica",
    title: "Sciatica & Pelvic Girdle Relief",
    subtitle: "Left-side lying bolster alignment & hip release",
    imagePath: "/src/assets/images/sciatica_hip_release_1796474168579.jpg",
    imageAlt: "Prenatal side-lying hip release with knee bolster illustration",
    duration: "6 mins · Evening or before sleep",
    steps: [
      "Lie comfortably on your left side with a firm pillow tucked between both knees and ankles.",
      "Keep hips stacked vertically and place a thin folded towel under your waist if needed.",
      "Gently glide the top knee open 12–15 cm like a clamshell while keeping feet touching.",
      "Lower slowly on an inhale for 8 repetitions per side without rolling the pelvis backward.",
    ],
    redFlagWarning:
      "Stop immediately if pain radiates sharply into the groin/pubic bone or causes sudden leg weakness.",
  },
  {
    id: "ankle-edema",
    title: "Ankle Swelling & Calf Pump",
    subtitle: "Venous return elevation & rhythmic dorsiflexion",
    imagePath: "/src/assets/images/ankle_swelling_elevation_1796474169400.jpg",
    imageAlt:
      "Expectant mother with legs elevated on cushions performing ankle pumps",
    duration: "10 mins · Mid-afternoon & evening",
    steps: [
      "Rest semi-reclined (never flat on your back in Trimester 2–3) with calves supported on stacked cushions.",
      "Flex toes slowly toward your shins for 2 seconds, then point toes gently away for 2 seconds.",
      "Complete 20 slow ankle pumps followed by 10 clockwise and counter-clockwise ankle circles.",
      "Pair with adequate water intake and avoid sitting with crossed legs for long stretches.",
    ],
    redFlagWarning:
      "Seek urgent medical care if swelling appears suddenly in only ONE calf with warmth/redness, or is accompanied by severe headache, facial puffiness, or blurred vision.",
  },
  {
    id: "diastasis-recti",
    title: "Diastasis Recti Self-Check & Core Hug",
    subtitle: "Postpartum linea alba check & breath-led recovery",
    imagePath:
      "/src/assets/images/postpartum_diastasis_recovery_1796474168209.jpg",
    imageAlt: "Postpartum mother performing gentle Diastasis Recti abdominal check",
    duration: "4 mins · Postpartum daily check",
    steps: [
      "Lie on your back with knees bent and feet flat; keep neck and jaw completely relaxed.",
      "Place two fingers gently just above your belly button, exhale, and lift only your head 2 cm.",
      "Note the width and firmness between the abdominal muscles without forcing a sit-up.",
      "Lower your head and practice 6 diaphragmatic 'belly hug' exhales drawing navel softly inward.",
    ],
    redFlagWarning:
      "Stop any exercise causing abdominal doming/coning along the midline, C-section scar pulling, or pelvic heaviness.",
  },
];
