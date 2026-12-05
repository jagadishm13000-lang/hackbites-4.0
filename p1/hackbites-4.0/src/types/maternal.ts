export type AppLanguage = "en" | "hi" | "kn";

export type PregnancyStage =
  | "trimester_1"
  | "trimester_2"
  | "trimester_3"
  | "postpartum";

export type RiskLevel = "low" | "moderate" | "high";

/**
 * Shared Maternal Health Connect Data Models
 * Field names are kept exact to match ASHA & Doctor portals.
 */
export type AllergyType = "nuts" | "dairy" | "gluten" | "eggs" | "seafood";

export type DietaryPreference =
  | "vegetarian"
  | "vegan"
  | "jain"
  | "eggetarian";

export interface PregnantWoman {
  id: string;
  name: string;
  age: number;
  village: string;
  trimester: 1 | 2 | 3 | "postpartum";
  stage: PregnancyStage;
  dueDate: string; // ISO date YYYY-MM-DD (or delivery date when postpartum)
  linkedAshaId: string;
  linkedDoctorId: string;
  riskLevel: RiskLevel;
  // Supporting portal fields
  phone: string;
  pregnancyWeek: number; // 1-40 during pregnancy, or weeks after birth
  allergies: AllergyType[];
  dietaryRestrictions: DietaryPreference[];
}

export interface EpdsAnswerEntry {
  questionId: string;
  answerIndex: number;
  score: number; // 0-3 (higher means needs extra gentle support)
}

export interface MoodCheckIn {
  id: string;
  patientId: string;
  date: string; // YYYY-MM-DD
  moodEmoji: "😊" | "😌" | "😴" | "😟" | "😢";
  ppdScreenAnswers: EpdsAnswerEntry[];
  flaggedForFollowup: boolean;
}

export type OilLevel = "low" | "medium" | "high";

export interface NutritionLog {
  id: string;
  patientId: string;
  date: string; // YYYY-MM-DD
  fruits: number;
  greens: number;
  protein: number;
  grains: number;
  dairy: number;
  nuts: number;
  junkFood: number;
  oilLevel: OilLevel;
  waterGlasses: number;
  ironTaken: boolean;
  calciumTaken: boolean;
  synced?: boolean;
  updatedAt?: string;
}

export interface RiskFlag {
  id: string;
  patientId: string;
  createdAt: string;
  source: "mood_checkin" | "self_reported" | "asha_observation" | "nutrition";
  severity: RiskLevel; // Hidden from woman; shown only to ASHA/Doctor
  category: "emotional" | "hydration" | "nutrition" | "physical_comfort";
  summaryForAsha: string; // Clinical summary for ASHA/Doctor
  gentleNudgeForMother: string; // Warm, non-alarming guidance shown to the mother
  gentleNudgeHi?: string;
  gentleNudgeKn?: string;
  resolved: boolean;
  selfReported?: boolean;
}

export interface AshaWorker {
  id: string;
  name: string;
  village: string;
  centerName: string;
  phone: string;
  photoUrl: string;
  nextVisitDay: string;
  languages: string[];
}

export interface DoctorProfile {
  id: string;
  name: string;
  clinicName: string;
  phone: string;
}

export interface VisitRequest {
  id: string;
  patientId: string;
  ashaId: string;
  preferredSlot: "today_evening" | "tomorrow_morning" | "friday_visit";
  reasonIcon: "chat" | "checkup" | "nutrition" | "rest";
  createdAt: string;
  status: "requested" | "confirmed";
}

export interface VoiceMessage {
  id: string;
  patientId: string;
  ashaId: string;
  durationSeconds: number;
  createdAt: string;
  topicLabel: string;
  audioUrl?: string;
}

export interface WaterReminderSettings {
  enabled: boolean;
  times: string[]; // HH:MM 24-hour strings
  lastNotifiedSlot?: string; // "YYYY-MM-DD HH:MM"
}

export type MealSlot = "breakfast" | "lunch" | "snack" | "dinner";

export type MealNutrientFocus =
  | "iron"
  | "calcium"
  | "protein"
  | "folate"
  | "dha"
  | "vitamin_d";

export interface DailyMealPlan {
  breakfast: string; // recipeId
  lunch: string; // recipeId
  snack: string; // recipeId
  dinner: string; // recipeId
  eaten: MealSlot[];
  variationSeed?: number;
}

export interface WeeklyFocusItem {
  day: string; // Mon..Sun
  date: string; // YYYY-MM-DD
  dayIndex: number; // 0..6
  nutrientFocus: MealNutrientFocus;
  label: string;
}

export interface MealPlanningState {
  patientId: string;
  date: string; // YYYY-MM-DD
  pregnancyWeek: number;
  trimester: 1 | 2 | 3 | "postpartum";
  allergies: AllergyType[];
  dietaryRestrictions: DietaryPreference[];
  dailyMealPlan: DailyMealPlan;
  weeklyFocus: WeeklyFocusItem[];
}

export type AppointmentType =
  | "routine checkup"
  | "ultrasound"
  | "vaccination"
  | "high-risk follow-up"
  | "postpartum visit";

export type AppointmentStatus =
  | "upcoming"
  | "completed"
  | "missed"
  | "cancelled";

export interface Appointment {
  id: string;
  patientId: string;
  doctorId: string;
  ashaId: string;
  date: string; // YYYY-MM-DD
  time: string; // e.g. "11:00 AM"
  type: AppointmentType;
  location: string; // PHC/hospital name + village/area
  status: AppointmentStatus;
  notes: string;
  reminderSent: boolean;
  confirmationStatus?: "awaiting_confirmation" | "confirmed";
  voiceNoteLabel?: string;
  voiceNoteDurationSec?: number;
  synced?: boolean;
  updatedAt?: string;
}

export type PortalTab =
  | "home"
  | "checkin"
  | "nutrition"
  | "food_summary"
  | "stage_nutrition"
  | "meal_planning"
  | "appointments"
  | "progress"
  | "asha"
  | "onboarding";
