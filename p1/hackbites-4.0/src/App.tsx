import {
  Droplets,
  Home,
  PhoneCall,
  Plus,
  SmilePlus,
  Stethoscope,
  TrendingUp,
  UserCog,
  Utensils,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AppointmentsScreen } from "./components/AppointmentsScreen";
import { DailyCheckInScreen } from "./components/DailyCheckInScreen";
import { DailyNutritionScreen } from "./components/DailyNutritionScreen";
import { FoodSummaryScreen } from "./components/FoodSummaryScreen";
import { HomeDashboard } from "./components/HomeDashboard";
import { MealPlanningHub, type MealHubSubTab } from "./components/MealPlanningHub";
import { MyProgressScreen } from "./components/MyProgressScreen";
import { OnboardingScreen } from "./components/OnboardingScreen";
import { StageNutritionScreen } from "./components/StageNutritionScreen";
import { TalkToAshaScreen } from "./components/TalkToAshaScreen";
import { UI_COPY } from "./data/i18n";
import type { RecipeItem } from "./data/mealPlanningData";
import {
  SAMPLE_APPOINTMENTS,
  SAMPLE_DOCTORS,
  SAMPLE_MOOD_CHECKINS,
  SAMPLE_NUTRITION_LOGS,
  SAMPLE_RISK_FLAGS,
  SAMPLE_VOICE_MESSAGES,
  SAMPLE_WOMAN,
} from "./data/mockData";
import type {
  AllergyType,
  AppLanguage,
  Appointment,
  AshaWorker,
  DietaryPreference,
  DoctorProfile,
  MealPlanningState,
  MealSlot,
  MoodCheckIn,
  NutritionLog,
  PortalTab,
  PregnantWoman,
  RiskFlag,
  VisitRequest,
  VoiceMessage,
  WaterReminderSettings,
} from "./types/maternal";
import { reconcileAppointmentsWithDate } from "./utils/appointments";
import {
  buildMealPlanningState,
  generateDailyMealPlan,
  getLocalIsoDate,
} from "./utils/mealPlanner";
import {
  DEFAULT_WATER_REMINDER_TIMES,
  triggerWaterPushNotification,
} from "./utils/waterReminders";
import { detectConsistentNutritionGap } from "./utils/stageNutrition";

interface PortalState {
  woman: PregnantWoman;
  ashaDetails: AshaWorker | null;
  doctorDetails: DoctorProfile | null;
  moodLogs: MoodCheckIn[];
  nutritionLogs: NutritionLog[];
  riskFlags: RiskFlag[];
  visitRequests: VisitRequest[];
  voiceMessages: VoiceMessage[];
  appointments: Appointment[];
  language: AppLanguage;
  waterReminders: WaterReminderSettings;
  mealPlanning: MealPlanningState;
}

const STORAGE_KEY = "mhc_woman_portal_state_v1";

function normalizeNutritionLog(raw: Record<string, unknown>, fallbackPatientId: string): NutritionLog {
  if (typeof raw.fruits === "number" && typeof raw.greens === "number") {
    return {
      id: String(raw.id || `nut_${Date.now()}`),
      patientId: String(raw.patientId || fallbackPatientId),
      date: String(raw.date || new Date().toISOString().slice(0, 10)),
      fruits: Number(raw.fruits) || 0,
      greens: Number(raw.greens) || 0,
      protein: Number(raw.protein) || 0,
      grains: Number(raw.grains) || 0,
      dairy: Number(raw.dairy) || 0,
      nuts: Number(raw.nuts) || 0,
      junkFood: Number(raw.junkFood) || 0,
      oilLevel:
        raw.oilLevel === "low" || raw.oilLevel === "high" ? raw.oilLevel : "medium",
      waterGlasses: Number(raw.waterGlasses) || 0,
      ironTaken: Boolean(raw.ironTaken),
      calciumTaken: Boolean(raw.calciumTaken),
      synced: Boolean(raw.synced),
      updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : undefined,
    };
  }

  const legacyMeals = (raw.mealsLogged as Record<string, unknown> | undefined) || {};
  return {
    id: String(raw.id || `nut_${Date.now()}`),
    patientId: String(raw.patientId || fallbackPatientId),
    date: String(raw.date || new Date().toISOString().slice(0, 10)),
    fruits: Number(legacyMeals.fruits) || 0,
    greens: Number(legacyMeals.veg) || 0,
    protein: Number(legacyMeals.protein) || 0,
    grains: Number(legacyMeals.grains) || 0,
    dairy: 0,
    nuts: 0,
    junkFood: 0,
    oilLevel: "medium",
    waterGlasses: Number(legacyMeals.waterGlasses) || 0,
    ironTaken: Boolean(legacyMeals.ironTablet),
    calciumTaken: false,
    synced: true,
  };
}

function loadInitialState(): PortalState {
  const now = new Date();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PortalState>;
      if (parsed && parsed.woman && Array.isArray(parsed.moodLogs)) {
        const woman: PregnantWoman = {
          ...SAMPLE_WOMAN,
          ...parsed.woman,
          allergies: Array.isArray(parsed.woman.allergies)
            ? parsed.woman.allergies
            : [],
          dietaryRestrictions: Array.isArray(parsed.woman.dietaryRestrictions)
            ? parsed.woman.dietaryRestrictions
            : [],
        };
        const patientId = woman.id || SAMPLE_WOMAN.id;
        const lang = parsed.language || "en";
        const normalizedNutrition = Array.isArray(parsed.nutritionLogs)
          ? parsed.nutritionLogs.map((n) =>
              normalizeNutritionLog(n as unknown as Record<string, unknown>, patientId)
            )
          : SAMPLE_NUTRITION_LOGS;
        const initialAppointments = reconcileAppointmentsWithDate(
          Array.isArray(parsed.appointments)
            ? parsed.appointments
            : SAMPLE_APPOINTMENTS,
          getLocalIsoDate(now)
        );
        const savedAsha =
          parsed.ashaDetails && parsed.ashaDetails.name
            ? parsed.ashaDetails
            : null;
        const savedDoctor =
          parsed.doctorDetails && parsed.doctorDetails.name
            ? parsed.doctorDetails
            : null;
        return {
          woman,
          ashaDetails: savedAsha,
          doctorDetails: savedDoctor,
          moodLogs: parsed.moodLogs,
          nutritionLogs: normalizedNutrition,
          riskFlags: parsed.riskFlags || SAMPLE_RISK_FLAGS,
          visitRequests: savedAsha ? parsed.visitRequests || [] : [],
          voiceMessages: savedAsha ? parsed.voiceMessages || [] : [],
          appointments: initialAppointments,
          language: lang,
          waterReminders: parsed.waterReminders || {
            enabled: false,
            times: DEFAULT_WATER_REMINDER_TIMES,
          },
          mealPlanning: buildMealPlanningState(
            woman,
            now,
            lang,
            parsed.mealPlanning
          ),
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return {
    woman: SAMPLE_WOMAN,
    ashaDetails: null,
    doctorDetails: null,
    moodLogs: SAMPLE_MOOD_CHECKINS,
    nutritionLogs: SAMPLE_NUTRITION_LOGS,
    riskFlags: SAMPLE_RISK_FLAGS,
    visitRequests: [],
    voiceMessages: SAMPLE_VOICE_MESSAGES,
    appointments: reconcileAppointmentsWithDate(
      SAMPLE_APPOINTMENTS,
      getLocalIsoDate(now)
    ),
    language: "en",
    waterReminders: {
      enabled: false,
      times: DEFAULT_WATER_REMINDER_TIMES,
    },
    mealPlanning: buildMealPlanningState(SAMPLE_WOMAN, now, "en"),
  };
}

function createEmptyTodayNutrition(patientId: string, date: string): NutritionLog {
  return {
    id: `nut_${date}`,
    patientId,
    date,
    fruits: 0,
    greens: 0,
    protein: 0,
    grains: 0,
    dairy: 0,
    nuts: 0,
    junkFood: 0,
    oilLevel: "medium",
    waterGlasses: 0,
    ironTaken: false,
    calciumTaken: false,
    synced: typeof navigator !== "undefined" ? navigator.onLine : true,
  };
}

export function App() {
  const [state, setState] = useState<PortalState>(loadInitialState);
  const [activeTab, setActiveTab] = useState<PortalTab>("home");
  const [mealHubSubTab, setMealHubSubTab] = useState<MealHubSubTab>("today");
  const [todayIso, setTodayIso] = useState<string>(() => getLocalIsoDate(new Date()));
  const [selectedDate, setSelectedDate] = useState<string>(() => getLocalIsoDate(new Date()));
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [reminderBanner, setReminderBanner] = useState<{
    title: string;
    body: string;
  } | null>(null);

  // Offline-first persistence
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage errors
    }
  }, [state]);

  // Keep todayIso, meal planning, and missed/reminder appointment status synced to calendar
  useEffect(() => {
    const syncCalendar = () => {
      const now = new Date();
      const nextIso = getLocalIsoDate(now);
      setTodayIso((prev) => (prev === nextIso ? prev : nextIso));
      setState((prev) => {
        const refreshed = buildMealPlanningState(
          prev.woman,
          now,
          prev.language,
          prev.mealPlanning
        );
        const reconciledAppointments = reconcileAppointmentsWithDate(
          prev.appointments,
          nextIso
        );
        if (
          JSON.stringify(refreshed) === JSON.stringify(prev.mealPlanning) &&
          reconciledAppointments === prev.appointments
        ) {
          return prev;
        }
        return {
          ...prev,
          mealPlanning: refreshed,
          appointments: reconciledAppointments,
        };
      });
    };

    syncCalendar();
    const timer = window.setInterval(syncCalendar, 60000);
    return () => window.clearInterval(timer);
  }, [state.woman, state.language]);

  // Listen to online/offline status & auto-sync pending local nutrition & appointment records when online
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setState((prev) => ({
        ...prev,
        nutritionLogs: prev.nutritionLogs.map((n) =>
          n.synced ? n : { ...n, synced: true }
        ),
        appointments: prev.appointments.map((a) =>
          a.synced === false ? { ...a, synced: true } : a
        ),
      }));
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  const linkedAsha: AshaWorker = useMemo(() => {
    if (state.ashaDetails) return state.ashaDetails;
    return {
      id: "asha_unlinked",
      name: "",
      village: state.woman.village,
      centerName: "",
      phone: "",
      photoUrl: "",
      nextVisitDay: "",
      languages: [],
    };
  }, [state.ashaDetails, state.woman.village]);

  const effectiveDoctors: DoctorProfile[] = useMemo(() => {
    if (state.doctorDetails) {
      return [state.doctorDetails, ...SAMPLE_DOCTORS];
    }
    return SAMPLE_DOCTORS;
  }, [state.doctorDetails]);

  const todayMood = useMemo(
    () => state.moodLogs.find((m) => m.date === todayIso),
    [state.moodLogs, todayIso]
  );

  const todayNutrition = useMemo(
    () =>
      state.nutritionLogs.find((n) => n.date === todayIso) ||
      createEmptyTodayNutrition(state.woman.id, todayIso),
    [state.nutritionLogs, state.woman.id, todayIso]
  );

  const selectedMood = useMemo(
    () => state.moodLogs.find((m) => m.date === selectedDate),
    [state.moodLogs, selectedDate]
  );

  const selectedNutrition = useMemo(
    () =>
      state.nutritionLogs.find((n) => n.date === selectedDate) ||
      createEmptyTodayNutrition(state.woman.id, selectedDate),
    [state.nutritionLogs, state.woman.id, selectedDate]
  );

  const activeGentleFlags = useMemo(
    () => state.riskFlags.filter((f) => !f.resolved),
    [state.riskFlags]
  );

  const upsertNutritionForDate = (updated: NutritionLog) => {
    const targetDate = updated.date || selectedDate || todayIso;
    const stamped: NutritionLog = {
      ...updated,
      id: updated.id || `nut_${targetDate}`,
      patientId: state.woman.id,
      date: targetDate,
      synced: isOnline,
      updatedAt: new Date().toISOString(),
    };
    setState((prev) => {
      const exists = prev.nutritionLogs.some((n) => n.date === targetDate);
      const nextLogs = exists
        ? prev.nutritionLogs.map((n) => (n.date === targetDate ? stamped : n))
        : [...prev.nutritionLogs, stamped];

      const autoGapFlag = detectConsistentNutritionGap(
        nextLogs,
        prev.woman.pregnancyWeek,
        prev.woman.stage,
        prev.woman.id
      );
      const hasAutoFlagAlready =
        autoGapFlag && prev.riskFlags.some((f) => f.id === autoGapFlag.id);

      return {
        ...prev,
        nutritionLogs: nextLogs,
        riskFlags:
          autoGapFlag && !hasAutoFlagAlready
            ? [autoGapFlag, ...prev.riskFlags]
            : prev.riskFlags,
      };
    });
  };

  const handleQuickAddWater = () => {
    const nextGlasses = Math.min(12, todayNutrition.waterGlasses + 1);
    upsertNutritionForDate({
      ...todayNutrition,
      date: todayIso,
      waterGlasses: nextGlasses,
    });
  };

  const handleSaveCheckIn = (
    mood: MoodCheckIn,
    nutrition: NutritionLog,
    selfReportedFlag?: RiskFlag
  ) => {
    const moodDate = mood.date || selectedDate || todayIso;
    const nutDate = nutrition.date || selectedDate || todayIso;
    const stampedMood: MoodCheckIn = {
      ...mood,
      patientId: state.woman.id,
      date: moodDate,
    };
    const stampedNutrition: NutritionLog = {
      ...nutrition,
      id: nutrition.id || `nut_${nutDate}`,
      patientId: state.woman.id,
      date: nutDate,
      synced: isOnline,
      updatedAt: new Date().toISOString(),
    };

    setState((prev) => {
      const nextMoods = [
        ...prev.moodLogs.filter((m) => m.date !== stampedMood.date),
        stampedMood,
      ];
      const nextNutrition = [
        ...prev.nutritionLogs.filter((n) => n.date !== stampedNutrition.date),
        stampedNutrition,
      ];
      const autoGapFlag = detectConsistentNutritionGap(
        nextNutrition,
        prev.woman.pregnancyWeek,
        prev.woman.stage,
        prev.woman.id
      );
      let nextFlags = selfReportedFlag
        ? [selfReportedFlag, ...prev.riskFlags]
        : prev.riskFlags;
      if (autoGapFlag && !nextFlags.some((f) => f.id === autoGapFlag.id)) {
        nextFlags = [autoGapFlag, ...nextFlags];
      }
      return {
        ...prev,
        moodLogs: nextMoods,
        nutritionLogs: nextNutrition,
        riskFlags: nextFlags,
      };
    });
  };

  const fireWaterReminder = useCallback(
    (slotKey?: string) => {
      const result = triggerWaterPushNotification(
        todayNutrition.waterGlasses,
        state.language,
        () => setActiveTab("nutrition")
      );
      setReminderBanner({ title: result.title, body: result.body });
      if (slotKey) {
        setState((prev) => ({
          ...prev,
          waterReminders: {
            ...prev.waterReminders,
            lastNotifiedSlot: slotKey,
          },
        }));
      }
    },
    [todayNutrition.waterGlasses, state.language]
  );

  // Scheduled local push notification check every 15 seconds when reminders are enabled
  useEffect(() => {
    if (!state.waterReminders.enabled || state.waterReminders.times.length === 0) {
      return;
    }

    const checkSchedule = () => {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, "0");
      const mm = String(now.getMinutes()).padStart(2, "0");
      const currentHHMM = `${hh}:${mm}`;
      const slotKey = `${todayIso} ${currentHHMM}`;

      if (
        state.waterReminders.times.includes(currentHHMM) &&
        state.waterReminders.lastNotifiedSlot !== slotKey &&
        todayNutrition.waterGlasses < 8
      ) {
        fireWaterReminder(slotKey);
      }
    };

    checkSchedule();
    const intervalId = window.setInterval(checkSchedule, 15000);
    return () => window.clearInterval(intervalId);
  }, [
    state.waterReminders.enabled,
    state.waterReminders.times,
    state.waterReminders.lastNotifiedSlot,
    todayIso,
    todayNutrition.waterGlasses,
    fireWaterReminder,
  ]);

  const handleSaveProfile = (updatedWoman: PregnantWoman) => {
    setState((prev) => ({
      ...prev,
      woman: updatedWoman,
      mealPlanning: buildMealPlanningState(
        updatedWoman,
        new Date(),
        prev.language,
        prev.mealPlanning
      ),
    }));
    setActiveTab("home");
  };

  const handleMarkMealEaten = (slot: MealSlot, recipe: RecipeItem) => {
    setState((prev) => {
      if (prev.mealPlanning.dailyMealPlan.eaten.includes(slot)) {
        return prev;
      }
      const nextEaten: MealSlot[] = [
        ...prev.mealPlanning.dailyMealPlan.eaten,
        slot,
      ];
      const existingLog =
        prev.nutritionLogs.find((n) => n.date === todayIso) ||
        createEmptyTodayNutrition(prev.woman.id, todayIso);
      const impact = recipe.nutritionImpact;
      const updatedLog: NutritionLog = {
        ...existingLog,
        patientId: prev.woman.id,
        date: todayIso,
        fruits: existingLog.fruits + (impact.fruits || 0),
        greens: existingLog.greens + (impact.greens || 0),
        protein: existingLog.protein + (impact.protein || 0),
        grains: existingLog.grains + (impact.grains || 0),
        dairy: existingLog.dairy + (impact.dairy || 0),
        nuts: existingLog.nuts + (impact.nuts || 0),
        synced: isOnline,
        updatedAt: new Date().toISOString(),
      };
      const hasLog = prev.nutritionLogs.some((n) => n.date === todayIso);
      const nextLogs = hasLog
        ? prev.nutritionLogs.map((n) => (n.date === todayIso ? updatedLog : n))
        : [...prev.nutritionLogs, updatedLog];

      return {
        ...prev,
        nutritionLogs: nextLogs,
        mealPlanning: {
          ...prev.mealPlanning,
          dailyMealPlan: {
            ...prev.mealPlanning.dailyMealPlan,
            eaten: nextEaten,
          },
        },
      };
    });
  };

  const handleSwapSlotRecipe = (slot: MealSlot, recipeId: string) => {
    setState((prev) => ({
      ...prev,
      mealPlanning: {
        ...prev.mealPlanning,
        dailyMealPlan: {
          ...prev.mealPlanning.dailyMealPlan,
          [slot]: recipeId,
          eaten: prev.mealPlanning.dailyMealPlan.eaten.filter((s) => s !== slot),
        },
      },
    }));
  };

  const handleRegenerateMealPlan = () => {
    setState((prev) => {
      const nextSeed = (prev.mealPlanning.dailyMealPlan.variationSeed || 0) + 1;
      const freshPlan = generateDailyMealPlan(
        todayIso,
        prev.woman.pregnancyWeek,
        prev.woman.trimester,
        prev.woman.allergies || [],
        prev.woman.dietaryRestrictions || [],
        nextSeed
      );
      return {
        ...prev,
        mealPlanning: {
          ...prev.mealPlanning,
          dailyMealPlan: freshPlan,
        },
      };
    });
  };

  const handleUpdateDietaryPreferences = (
    allergies: AllergyType[],
    dietaryRestrictions: DietaryPreference[]
  ) => {
    setState((prev) => {
      const updatedWoman: PregnantWoman = {
        ...prev.woman,
        allergies,
        dietaryRestrictions,
      };
      return {
        ...prev,
        woman: updatedWoman,
        mealPlanning: buildMealPlanningState(
          updatedWoman,
          new Date(),
          prev.language,
          prev.mealPlanning
        ),
      };
    });
  };

  const handleBookAppointment = (appt: Appointment) => {
    setState((prev) => ({
      ...prev,
      appointments: [appt, ...prev.appointments],
    }));
  };

  const handleUpdateAppointment = (updated: Appointment) => {
    setState((prev) => ({
      ...prev,
      appointments: prev.appointments.map((a) =>
        a.id === updated.id ? updated : a
      ),
    }));
  };

  const handleSaveAshaDetails = (
    nextAsha: AshaWorker,
    nextDoctor: DoctorProfile | null
  ) => {
    setState((prev) => ({
      ...prev,
      ashaDetails: nextAsha,
      doctorDetails: nextDoctor,
      woman: {
        ...prev.woman,
        linkedAshaId: nextAsha.id,
        linkedDoctorId: nextDoctor ? nextDoctor.id : prev.woman.linkedDoctorId,
      },
    }));
  };

  const handleClearAshaDetails = () => {
    setState((prev) => ({
      ...prev,
      ashaDetails: null,
      doctorDetails: null,
    }));
  };

  const handleResetDemo = () => {
    const now = new Date();
    const fresh: PortalState = {
      woman: SAMPLE_WOMAN,
      ashaDetails: null,
      doctorDetails: null,
      moodLogs: SAMPLE_MOOD_CHECKINS,
      nutritionLogs: SAMPLE_NUTRITION_LOGS,
      riskFlags: SAMPLE_RISK_FLAGS,
      visitRequests: [],
      voiceMessages: SAMPLE_VOICE_MESSAGES,
      appointments: reconcileAppointmentsWithDate(
        SAMPLE_APPOINTMENTS,
        getLocalIsoDate(now)
      ),
      language: state.language,
      waterReminders: {
        enabled: false,
        times: DEFAULT_WATER_REMINDER_TIMES,
      },
      mealPlanning: buildMealPlanningState(SAMPLE_WOMAN, now, state.language),
    };
    setState(fresh);
    setSelectedDate(getLocalIsoDate(now));
    setActiveTab("home");
  };

  const navItems: Array<{
    id: Exclude<PortalTab, "onboarding">;
    label: string;
    mobileLabel: string;
    icon: typeof Home;
  }> = [
    { id: "home", label: UI_COPY.nav.home[state.language], mobileLabel: UI_COPY.nav.home[state.language], icon: Home },
    { id: "checkin", label: UI_COPY.nav.checkin[state.language], mobileLabel: UI_COPY.nav.checkin[state.language], icon: SmilePlus },
    { id: "nutrition", label: UI_COPY.nav.nutrition[state.language], mobileLabel: UI_COPY.nav.nutrition[state.language], icon: Utensils },
    { id: "appointments", label: UI_COPY.nav.appointments[state.language], mobileLabel: UI_COPY.nav.appointments[state.language], icon: Stethoscope },
    { id: "progress", label: UI_COPY.nav.progress[state.language], mobileLabel: UI_COPY.nav.progress[state.language], icon: TrendingUp },
    { id: "asha", label: UI_COPY.nav.asha[state.language], mobileLabel: UI_COPY.nav.asha[state.language], icon: PhoneCall },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[var(--mhc-canvas)] text-[var(--mhc-ink)]">
      {/* Three-zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-[var(--mhc-surface)]/95 backdrop-blur-md border-b border-[var(--mhc-border)]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => setActiveTab("home")}
            className="font-display text-lg sm:text-xl font-bold tracking-tight text-[var(--mhc-primary)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {UI_COPY.brand[state.language]}
          </button>

          <nav className="hidden md:flex items-center gap-4 lg:gap-5">
            {navItems.map((item) => {
              const active =
                activeTab === item.id ||
                (item.id === "nutrition" &&
                  (activeTab === "food_summary" ||
                    activeTab === "stage_nutrition" ||
                    activeTab === "meal_planning"));
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-2 text-sm font-semibold whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                    active
                      ? "border-[var(--mhc-primary)] text-[var(--mhc-primary)]"
                      : "border-transparent text-[var(--mhc-ink-secondary)] hover:text-[var(--mhc-ink)]"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab("onboarding")}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[var(--mhc-canvas-subtle)] hover:bg-[var(--mhc-border)] text-sm font-semibold text-[var(--mhc-ink)] inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <UserCog className="w-4 h-4 shrink-0" />
              <span>{UI_COPY.editProfile[state.language]}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 pt-6 pb-24 md:pb-10">
        {reminderBanner && (
          <div
            role="status"
            className="mb-6 p-4 rounded-2xl bg-[var(--mhc-primary-tint)] border border-[var(--mhc-primary)] flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[var(--mhc-primary)] text-white flex items-center justify-center shrink-0">
                <Droplets className="w-5 h-5" />
              </div>
              <div>
                <div className="font-bold text-base text-[var(--mhc-ink)]">
                  {reminderBanner.title}
                </div>
                <p className="text-sm text-[var(--mhc-ink-secondary)] mt-0.5">
                  {reminderBanner.body}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  handleQuickAddWater();
                  setReminderBanner(null);
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--mhc-primary)] hover:bg-[var(--mhc-primary-hover)] text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>
                  {state.language === "hi"
                    ? "+1 गिलास लॉग करें"
                    : state.language === "kn"
                      ? "+1 ಲೋಟ ಸೇರಿಸಿ"
                      : "Log +1 Glass"}
                </span>
              </button>
              <button
                type="button"
                aria-label="Dismiss reminder"
                onClick={() => setReminderBanner(null)}
                className="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--mhc-border-strong)] bg-[var(--mhc-surface)] flex items-center justify-center text-[var(--mhc-ink-secondary)] hover:text-[var(--mhc-ink)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}

        {activeTab === "onboarding" && (
          <OnboardingScreen
            woman={state.woman}
            ashaDetails={state.ashaDetails}
            language={state.language}
            waterReminders={state.waterReminders}
            onSaveProfile={handleSaveProfile}
            onUpdateWaterReminders={(next) =>
              setState((prev) => ({ ...prev, waterReminders: next }))
            }
            onTestWaterReminder={() => fireWaterReminder()}
            onResetDemo={handleResetDemo}
            onCancel={() => setActiveTab("home")}
          />
        )}

        {activeTab === "home" && (
          <HomeDashboard
            woman={state.woman}
            asha={linkedAsha}
            doctors={effectiveDoctors}
            appointments={state.appointments}
            language={state.language}
            todayMood={todayMood}
            todayNutrition={todayNutrition}
            moodLogs={state.moodLogs}
            nutritionLogs={state.nutritionLogs}
            gentleFlags={activeGentleFlags}
            onSelectDate={setSelectedDate}
            onNavigate={setActiveTab}
            onOpenMealPlanning={(subTab) => {
              setMealHubSubTab(subTab);
              setActiveTab("meal_planning");
            }}
            onQuickAddWater={handleQuickAddWater}
          />
        )}

        {activeTab === "checkin" && (
          <DailyCheckInScreen
            key={selectedDate}
            patientId={state.woman.id}
            woman={state.woman}
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            moodLogs={state.moodLogs}
            nutritionLogs={state.nutritionLogs}
            language={state.language}
            existingMood={selectedMood}
            existingNutrition={selectedNutrition}
            onSaveCheckIn={handleSaveCheckIn}
            onNavigate={setActiveTab}
          />
        )}

        {activeTab === "nutrition" && (
          <DailyNutritionScreen
            woman={state.woman}
            log={selectedNutrition}
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            nutritionLogs={state.nutritionLogs}
            moodLogs={state.moodLogs}
            language={state.language}
            isOnline={isOnline}
            onChange={upsertNutritionForDate}
            onNavigate={setActiveTab}
          />
        )}

        {activeTab === "food_summary" && (
          <FoodSummaryScreen
            woman={state.woman}
            asha={linkedAsha}
            todayLog={selectedNutrition}
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            moodLogs={state.moodLogs}
            nutritionLogs={state.nutritionLogs}
            language={state.language}
            onNavigate={setActiveTab}
          />
        )}

        {activeTab === "stage_nutrition" && (
          <StageNutritionScreen
            woman={state.woman}
            todayLog={selectedNutrition}
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            moodLogs={state.moodLogs}
            nutritionLogs={state.nutritionLogs}
            language={state.language}
            onNavigate={setActiveTab}
          />
        )}

        {activeTab === "meal_planning" && (
          <MealPlanningHub
            key={mealHubSubTab}
            woman={state.woman}
            mealPlanning={state.mealPlanning}
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            moodLogs={state.moodLogs}
            nutritionLogs={state.nutritionLogs}
            language={state.language}
            initialSubTab={mealHubSubTab}
            onNavigate={setActiveTab}
            onMarkMealEaten={handleMarkMealEaten}
            onSwapSlotRecipe={handleSwapSlotRecipe}
            onRegeneratePlan={handleRegenerateMealPlan}
            onUpdatePreferences={handleUpdateDietaryPreferences}
          />
        )}

        {activeTab === "appointments" && (
          <AppointmentsScreen
            woman={state.woman}
            asha={linkedAsha}
            doctors={effectiveDoctors}
            appointments={state.appointments}
            language={state.language}
            isOnline={isOnline}
            onBookAppointment={handleBookAppointment}
            onUpdateAppointment={handleUpdateAppointment}
            onNavigate={setActiveTab}
          />
        )}

        {activeTab === "progress" && (
          <MyProgressScreen
            woman={state.woman}
            language={state.language}
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            moodLogs={state.moodLogs}
            nutritionLogs={state.nutritionLogs}
            gentleFlags={activeGentleFlags}
            onNavigate={setActiveTab}
          />
        )}

        {activeTab === "asha" && (
          <TalkToAshaScreen
            patientId={state.woman.id}
            defaultVillage={state.woman.village}
            asha={state.ashaDetails}
            doctor={state.doctorDetails}
            language={state.language}
            visitRequests={state.visitRequests}
            voiceMessages={state.voiceMessages}
            onSaveAshaDetails={handleSaveAshaDetails}
            onClearAshaDetails={handleClearAshaDetails}
            onRequestVisit={(req) =>
              setState((prev) => ({
                ...prev,
                visitRequests: [req, ...prev.visitRequests],
              }))
            }
            onSendVoiceMessage={(msg) =>
              setState((prev) => ({
                ...prev,
                voiceMessages: [...prev.voiceMessages, msg],
              }))
            }
          />
        )}
      </main>

      {/* Mobile Fixed Bottom Thumb Navigation (<= 15% mobile height) */}
      <nav
        aria-label="Primary Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[var(--mhc-surface)]/95 backdrop-blur-md border-t border-[var(--mhc-border)]"
      >
        <div className="grid grid-cols-6 h-16">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              activeTab === item.id ||
              (item.id === "nutrition" &&
                (activeTab === "food_summary" ||
                  activeTab === "stage_nutrition" ||
                  activeTab === "meal_planning"));
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center gap-1 min-h-[44px] cursor-pointer transition-colors ${
                  active
                    ? "text-[var(--mhc-primary)] font-bold"
                    : "text-[var(--mhc-ink-secondary)] font-medium"
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" />
                <span className="text-[10px] leading-none whitespace-nowrap">
                  {item.mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export default App;
