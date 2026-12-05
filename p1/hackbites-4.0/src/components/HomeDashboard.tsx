import {
  BellRing,
  Calendar,
  CalendarDays,
  CheckCircle2,
  Droplets,
  FileText,
  HeartHandshake,
  Navigation,
  PhoneCall,
  Plus,
  SearchCheck,
  SmilePlus,
  Stethoscope,
  Target,
  TrendingUp,
  Utensils,
} from "lucide-react";
import type { MealHubSubTab } from "./MealPlanningHub";
import heroCareImg from "../assets/images/hero_maternal_care_1796472423937.jpg";
import { UI_COPY } from "../data/i18n";
import { MOTHER_PORTRAIT_URL } from "../data/mockData";
import type {
  AppLanguage,
  Appointment,
  AshaWorker,
  DoctorProfile,
  MoodCheckIn,
  NutritionLog,
  PortalTab,
  PregnantWoman,
  RiskFlag,
} from "../types/maternal";
import { useMemo } from "react";
import {
  buildDirectionsUrl,
  formatReminderLine,
  getAppointmentTypeMeta,
  getHomeAppointmentAlerts,
  resolveDoctorForId,
} from "../utils/appointments";
import { getLocalIsoDate, getStartOfCalendarWeek } from "../utils/mealPlanner";
import { computeTodayDayScorePct, hasAnyLoggedData } from "../utils/nutritionReport";
import { getStageTargets } from "../utils/stageNutrition";
import { formatReadableDate, formatShortCalendarDate } from "./MonthCalendarCard";
import { SpeakButton } from "./SpeakButton";

interface HomeDashboardProps {
  woman: PregnantWoman;
  asha: AshaWorker;
  doctors: DoctorProfile[];
  appointments: Appointment[];
  language: AppLanguage;
  todayMood?: MoodCheckIn;
  todayNutrition?: NutritionLog;
  moodLogs: MoodCheckIn[];
  nutritionLogs: NutritionLog[];
  gentleFlags: RiskFlag[];
  onSelectDate: (isoDate: string) => void;
  onNavigate: (tab: PortalTab) => void;
  onOpenMealPlanning?: (subTab: MealHubSubTab) => void;
  onQuickAddWater: () => void;
}

function getBabySizeComparison(week: number, stage: PregnantWoman["stage"], lang: AppLanguage) {
  if (stage === "postpartum") {
    return {
      emoji: "👶",
      text: {
        en: "Caring for you & your little one",
        hi: "आपकी और आपके नन्हे शिशु की देखभाल",
        kn: "ನಿಮ್ಮ ಮತ್ತು ನಿಮ್ಮ ಮಗುವಿನ ಆರೈಕೆ",
      }[lang],
    };
  }
  if (week <= 13) {
    return {
      emoji: "🍋",
      text: {
        en: "Baby is the size of a sweet lemon",
        hi: "शिशु अभी एक छोटे नींबू के बराबर है",
        kn: "ಮಗು ಈಗ ಒಂದು ನಿಂಬೆಹಣ್ಣಿನ ಗಾತ್ರದಲ್ಲಿದೆ",
      }[lang],
    };
  }
  if (week <= 27) {
    return {
      emoji: "🌽",
      text: {
        en: "Baby is the size of sweet corn and hears your voice",
        hi: "शिशु भुट्टे के बराबर है और आपकी आवाज़ सुन सकता है",
        kn: "ಮಗು ಮೆಕ್ಕೆಜೋಳದ ಗಾತ್ರದಲ್ಲಿದ್ದು ನಿಮ್ಮ ಧ್ವನಿಯನ್ನು ಕೇಳುತ್ತದೆ",
      }[lang],
    };
  }
  return {
    emoji: "🥥",
    text: {
      en: "Baby is growing strong like a coconut",
      hi: "शिशु नारियल जैसा बड़ा और मज़बूत हो रहा है",
      kn: "ಮಗು ತೆಂಗಿನಕಾಯಿಯಂತೆ ಬಲವಾಗಿ ಬೆಳೆಯುತ್ತಿದೆ",
    }[lang],
  };
}

export function HomeDashboard({
  woman,
  asha,
  doctors,
  appointments,
  language,
  todayMood,
  todayNutrition,
  moodLogs,
  nutritionLogs,
  gentleFlags,
  onSelectDate,
  onNavigate,
  onOpenMealPlanning,
  onQuickAddWater,
}: HomeDashboardProps) {
  const todayDate = new Date();
  const todayIso = getLocalIsoDate(todayDate);
  const targets = getStageTargets(woman.pregnancyWeek, woman.stage);

  const { dueReminders, missedRecent } = useMemo(
    () => getHomeAppointmentAlerts(appointments, woman.id, todayIso),
    [appointments, woman.id, todayIso]
  );

  const appointmentByDate = useMemo(() => {
    const map = new Map<string, Appointment>();
    for (const a of appointments) {
      if (a.patientId === woman.id && a.status !== "cancelled") {
        map.set(a.date, a);
      }
    }
    return map;
  }, [appointments, woman.id]);

  const moodByDate = useMemo(() => {
    const map = new Map<string, MoodCheckIn>();
    for (const m of moodLogs) map.set(m.date, m);
    return map;
  }, [moodLogs]);

  const nutritionByDate = useMemo(() => {
    const map = new Map<string, NutritionLog>();
    for (const n of nutritionLogs) map.set(n.date, n);
    return map;
  }, [nutritionLogs]);

  const thisWeekDays = useMemo(() => {
    const monday = getStartOfCalendarWeek(todayDate);
    return Array.from({ length: 7 }).map((_, idx) => {
      const d = new Date(
        monday.getFullYear(),
        monday.getMonth(),
        monday.getDate() + idx
      );
      const iso = getLocalIsoDate(d);
      const mood = moodByDate.get(iso);
      const nut = nutritionByDate.get(iso);
      const appt = appointmentByDate.get(iso);
      const hasNut = hasAnyLoggedData(nut);
      const scorePct = hasNut && nut ? computeTodayDayScorePct(nut, targets) : null;
      return {
        iso,
        weekday: d.toLocaleDateString("en-US", { weekday: "short" }),
        shortDate: formatShortCalendarDate(iso),
        isToday: iso === todayIso,
        isFuture: iso > todayIso,
        mood,
        nut,
        appt,
        scorePct,
      };
    });
  }, [todayIso, moodByDate, nutritionByDate, appointmentByDate, targets]);

  const waterGlasses = todayNutrition?.waterGlasses ?? 0;
  const progressPct =
    woman.stage === "postpartum"
      ? 100
      : Math.min(100, Math.max(5, Math.round((woman.pregnancyWeek / 40) * 100)));
  const comparison = getBabySizeComparison(woman.pregnancyWeek, woman.stage, language);

  const weekHeadline =
    woman.stage === "postpartum"
      ? `${UI_COPY.postpartumWeek[language]}: ${woman.pregnancyWeek}`
      : `${UI_COPY.weekLabel[language]} ${woman.pregnancyWeek} ${UI_COPY.of40[language]}`;

  const primaryNudge = gentleFlags[0];
  const nudgeText = primaryNudge
    ? language === "hi"
      ? primaryNudge.gentleNudgeHi || primaryNudge.gentleNudgeForMother
      : language === "kn"
        ? primaryNudge.gentleNudgeKn || primaryNudge.gentleNudgeForMother
        : primaryNudge.gentleNudgeForMother
    : language === "hi"
      ? "आप बहुत अच्छा कर रही हैं। आज थोड़ा आराम करें और पानी पिएं।"
      : language === "kn"
        ? "ನೀವು ಚೆನ್ನಾಗಿ ಮಾಡುತ್ತಿದ್ದೀರಿ. ಇಂದು ಸ್ವಲ್ಪ ವಿಶ್ರಾಂತಿ ಪಡೆಯಿರಿ ಮತ್ತು ನೀರು ಕುಡಿಯಿರಿ."
        : "You are doing wonderfully. Rest well and take gentle sips of water today.";

  const waterReminderText =
    language === "hi"
      ? `आज पानी पिएं (${waterGlasses} / 8 गिलास)`
      : language === "kn"
        ? `ಇಂದು ನೀರು ಕುಡಿಯಿರಿ (${waterGlasses} / 8 ಲೋಟ)`
        : `Drink more water today (${waterGlasses} of 8 glasses)`;

  const hasConfiguredAsha = asha.id !== "asha_unlinked" && Boolean(asha.name.trim());
  const ashaDisplayName = hasConfiguredAsha
    ? asha.name
    : language === "hi"
      ? "आशा कार्यकर्ता"
      : language === "kn"
        ? "ಆಶಾ ಕಾರ್ಯಕರ್ತೆ"
        : "ASHA Worker";

  const visitReminderText = !hasConfiguredAsha
    ? language === "hi"
      ? "अपनी आशा कार्यकर्ता की जानकारी जोड़ें"
      : language === "kn"
        ? "ನಿಮ್ಮ ಆಶಾ ಕಾರ್ಯಕರ್ತೆಯ ವಿವರ ಸೇರಿಸಿ"
        : "Add your ASHA worker details"
    : asha.nextVisitDay
      ? language === "hi"
        ? `${asha.name} दीदी की विज़िट: ${asha.nextVisitDay}`
        : language === "kn"
          ? `${asha.name} ಅವರ ಭೇಟಿ: ${asha.nextVisitDay}`
          : `ASHA visit due ${asha.nextVisitDay}`
      : language === "hi"
        ? `${asha.name} से जुड़ें`
        : language === "kn"
          ? `${asha.name} ಅವರೊಂದಿಗೆ ಸಂಪರ್ಕಿಸಿ`
          : `Connect with ${asha.name}`;

  const speakSummary = `${UI_COPY.greeting[language]} ${woman.name}. ${weekHeadline}. ${comparison.text}. ${waterReminderText}. ${visitReminderText}.`;

  return (
    <div className="space-y-6 pb-8">
      {/* Auto-Generated Doctor Appointment Reminder Banner (1 day before & day-of) */}
      {dueReminders.map((appt) => {
        const doc = resolveDoctorForId(appt.doctorId, doctors);
        const reminderLine = formatReminderLine(appt, doc.name, todayIso, language);
        const typeMeta = getAppointmentTypeMeta(appt.type);

        return (
          <section
            key={appt.id}
            role="status"
            className="p-4 sm:p-5 rounded-2xl bg-[#F0FDFA] border border-[#0F766E] flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs"
          >
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-[#0F766E] text-white flex items-center justify-center shrink-0">
                <BellRing className="w-5 h-5" />
              </div>
              <div>
                <div className="text-base sm:text-lg font-bold text-[var(--mhc-ink)]">
                  {typeMeta.emoji} {reminderLine}
                </div>
                <div className="text-sm text-[var(--mhc-ink-secondary)] mt-0.5">
                  📍 {appt.location}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <SpeakButton text={`${reminderLine}. At ${appt.location}`} language={language} compact />
              <a
                href={buildDirectionsUrl(appt.location)}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#99F6E4] text-xs font-bold text-[#0F766E] inline-flex items-center gap-1.5"
              >
                <Navigation className="w-4 h-4 shrink-0" />
                <span>
                  {language === "hi" ? "रास्ता" : language === "kn" ? "ದಾರಿ" : "Directions"}
                </span>
              </a>
              <button
                type="button"
                onClick={() => onNavigate("appointments")}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold cursor-pointer"
              >
                {language === "hi"
                  ? "विवरण देखें"
                  : language === "kn"
                    ? "ವಿವರ ನೋಡಿ"
                    : "View Visit"}
              </button>
            </div>
          </section>
        );
      })}

      {/* Auto-Flagged Missed Appointment Gentle Notice */}
      {missedRecent.length > 0 && (
        <section className="p-4 sm:p-5 rounded-2xl bg-[#FEF3C7] border border-[#F59E0B] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-sm font-bold text-[#B45309]">
              {getAppointmentTypeMeta(missedRecent[0].type).emoji}{" "}
              {formatReadableDate(missedRecent[0].date, language)}
            </div>
            <p className="text-sm sm:text-base font-semibold text-[var(--mhc-ink)] mt-0.5">
              {language === "hi"
                ? "लगता है यह जाँच छूट गई है — नया समय तय करने के लिए अपनी आशा दीदी को बताएं।"
                : language === "kn"
                  ? "ನೀವು ಈ ಭೇಟಿಯನ್ನು ತಪ್ಪಿಸಿಕೊಂಡಿರಬಹುದು — ಹೊಸ ದಿನಾಂಕಕ್ಕೆ ಆಶಾ ಅವರಿಗೆ ತಿಳಿಸಿ."
                  : "Looks like you may have missed this — let your ASHA know if you need to reschedule."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate("appointments")}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0F766E] text-white text-xs font-bold cursor-pointer"
            >
              {language === "hi" ? "फिर से बुक करें" : language === "kn" ? "ಮತ್ತೆ ಬುಕ್ ಮಾಡಿ" : "Reschedule"}
            </button>
            <button
              type="button"
              onClick={() => onNavigate("asha")}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-white border border-[#D1CBC0] text-xs font-bold text-[var(--mhc-ink)] cursor-pointer"
            >
              {language === "hi" ? "आशा से बात करें" : language === "kn" ? "ಆಶಾ ಜೊತೆ ಮಾತನಾಡಿ" : `Tell ${ashaDisplayName}`}
            </button>
          </div>
        </section>
      )}

      {/* Hero Banner with Pregnancy Progress */}
      <section className="mhc-card overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-6 md:p-8 flex flex-col justify-between gap-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <img
                src={MOTHER_PORTRAIT_URL}
                alt={woman.name}
                referrerPolicy="no-referrer"
                className="w-16 h-16 rounded-2xl object-cover shrink-0 bg-[var(--mhc-primary-soft)]"
              />
              <div className="min-w-0">
                <p className="text-sm font-medium text-[var(--mhc-ink-secondary)]">
                  {UI_COPY.greeting[language]} · {woman.village}
                </p>
                <h1 className="text-2xl md:text-3xl font-bold text-[var(--mhc-ink)] truncate">
                  {woman.name}
                </h1>
              </div>
            </div>
            <SpeakButton text={speakSummary} language={language} compact />
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div className="flex flex-wrap items-baseline gap-2.5">
                <span className="text-2xl md:text-3xl font-bold text-[var(--mhc-primary)] font-display tabular-nums">
                  {weekHeadline}
                </span>
                {woman.dueDate && woman.stage !== "postpartum" && (
                  <span className="text-xs font-semibold text-[var(--mhc-ink-secondary)]">
                    ·{" "}
                    {language === "hi"
                      ? `अनुमानित तारीख: ${formatShortCalendarDate(woman.dueDate)}`
                      : language === "kn"
                        ? `ನಿರೀಕ್ಷಿತ ದಿನಾಂಕ: ${formatShortCalendarDate(woman.dueDate)}`
                        : `Due ${formatShortCalendarDate(woman.dueDate)}`}
                  </span>
                )}
              </div>
              <span className="text-sm font-semibold text-[var(--mhc-ink-secondary)] tabular-nums">
                {progressPct}%
              </span>
            </div>

            <div
              className="w-full h-4 rounded-full bg-[var(--mhc-canvas-subtle)] overflow-hidden border border-[var(--mhc-border)]"
              role="progressbar"
              aria-valuenow={progressPct}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full rounded-full bg-[var(--mhc-primary)] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <div className="flex items-center gap-3 pt-1 text-base font-medium text-[var(--mhc-ink)]">
              <span className="text-2xl" aria-hidden="true">
                {comparison.emoji}
              </span>
              <span>{comparison.text}</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              onClick={() => onNavigate("checkin")}
              className="min-h-[52px] px-6 py-3 rounded-2xl bg-[var(--mhc-primary)] hover:bg-[var(--mhc-primary-hover)] text-white text-base font-semibold inline-flex items-center gap-2.5 transition-colors cursor-pointer"
            >
              <SmilePlus className="w-5 h-5 shrink-0" />
              <span>{UI_COPY.dailyCheckInCta[language]}</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate("appointments")}
              className="min-h-[52px] px-5 py-3 rounded-2xl bg-[#F7F3EE] hover:bg-[#EFE8DF] text-[var(--mhc-ink)] border border-[#E6DFD5] text-base font-semibold inline-flex items-center gap-2.5 transition-colors cursor-pointer"
            >
              <Stethoscope className="w-5 h-5 text-[#0F766E] shrink-0" />
              <span>{UI_COPY.nav.appointments[language]}</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate("asha")}
              className="min-h-[52px] px-5 py-3 rounded-2xl bg-[var(--mhc-primary-tint)] hover:bg-[var(--mhc-primary-soft)] text-[var(--mhc-primary)] border border-[var(--mhc-primary-soft)] text-base font-semibold inline-flex items-center gap-2.5 transition-colors cursor-pointer"
            >
              <PhoneCall className="w-5 h-5 shrink-0" />
              <span>{UI_COPY.talkToAsha[language]}</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 relative min-h-[200px] lg:min-h-full bg-[var(--mhc-canvas-subtle)]">
          <img
            src={heroCareImg}
            alt="Fresh fruits, green vegetables, and clean drinking water on a sunlit wooden table"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover lg:absolute lg:inset-0"
          />
        </div>
      </section>

      {/* Today's Reminders & Gentle Reassurance */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 mhc-card p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-bold text-[var(--mhc-ink)]">
              {language === "hi"
                ? "आज के ज़रूरी काम"
                : language === "kn"
                  ? "ಇಂದಿನ ನೆನಪುಗಳು"
                  : "Today's Reminders"}
            </h2>
            <SpeakButton text={`${waterReminderText}. ${visitReminderText}`} language={language} compact />
          </div>

          <div className="space-y-3">
            {/* Water Reminder Row */}
            <div className="p-4 rounded-2xl bg-[var(--mhc-canvas)] border border-[var(--mhc-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-[var(--mhc-primary-soft)] text-[var(--mhc-primary)] flex items-center justify-center shrink-0">
                  <Droplets className="w-6 h-6" />
                </div>
                <div>
                  <div className="font-semibold text-base text-[var(--mhc-ink)]">
                    {waterReminderText}
                  </div>
                  <div className="flex items-center gap-1 mt-1.5" aria-hidden="true">
                    {Array.from({ length: 8 }).map((_, idx) => (
                      <span
                        key={idx}
                        className={`w-5 h-2.5 rounded-sm ${
                          idx < waterGlasses
                            ? "bg-[var(--mhc-primary)]"
                            : "bg-[var(--mhc-border)]"
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={onQuickAddWater}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--mhc-primary)] hover:bg-[var(--mhc-primary-hover)] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>
                  {language === "hi" ? "+1 गिलास" : language === "kn" ? "+1 ಲೋಟ" : "+1 Glass"}
                </span>
              </button>
            </div>

            {/* ASHA Visit Reminder Row */}
            <button
              type="button"
              onClick={() => onNavigate("asha")}
              className="w-full p-4 rounded-2xl bg-[var(--mhc-warm-bg)] border border-[var(--mhc-warm-border)] flex items-center justify-between gap-4 text-left hover:brightness-[0.98] transition cursor-pointer"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-white/80 text-[var(--mhc-warm)] flex items-center justify-center shrink-0">
                  <Calendar className="w-6 h-6" />
                </div>
                <div>
                  <div className="font-semibold text-base text-[var(--mhc-ink)]">
                    {visitReminderText}
                  </div>
                  <div className="text-sm text-[var(--mhc-ink-secondary)] mt-0.5">
                    {hasConfiguredAsha
                      ? `${asha.name}${asha.centerName ? ` · ${asha.centerName}` : ""}`
                      : language === "hi"
                        ? "नाम और फ़ोन नंबर दर्ज करने के लिए टैप करें"
                        : language === "kn"
                          ? "ಹೆಸರು ಮತ್ತು ಫೋನ್ ಸಂಖ್ಯೆ ನಮೂದಿಸಲು ಟ್ಯಾಪ್ ಮಾಡಿ"
                          : "Tap to enter her name & phone number"}
                  </div>
                </div>
              </div>
              <span className="text-sm font-semibold text-[var(--mhc-warm)] whitespace-nowrap shrink-0">
                {language === "hi" ? "देखें →" : language === "kn" ? "ನೋಡಿ →" : "View →"}
              </span>
            </button>
          </div>
        </section>

        {/* Warm Gentle Nudge & Quick Status */}
        <section className="lg:col-span-5 mhc-card p-6 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-base font-bold text-[var(--mhc-ink)]">
                <HeartHandshake className="w-5 h-5 text-[var(--mhc-primary)] shrink-0" />
                <span>
                  {language === "hi"
                    ? "आपके लिए प्यार भरा संदेश"
                    : language === "kn"
                      ? "ನಿಮಗಾಗಿ ಪ್ರೀತಿಯ ಮಾತು"
                      : "A Gentle Note for You"}
                </span>
              </div>
              <SpeakButton text={nudgeText} language={language} compact />
            </div>

            <p className="p-4 rounded-2xl bg-[var(--mhc-primary-tint)] border border-[var(--mhc-primary-soft)] text-base leading-relaxed text-[var(--mhc-ink)]">
              {nudgeText}
            </p>
          </div>

          {/* Today's Check-in Snapshot */}
          <div className="pt-4 border-t border-[var(--mhc-border)] flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              {todayMood ? (
                <>
                  <span className="text-3xl" aria-hidden="true">
                    {todayMood.moodEmoji}
                  </span>
                  <div>
                    <div className="text-sm font-semibold text-[var(--mhc-good)] flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>
                        {language === "hi"
                          ? "आज की जाँच हो गई"
                          : language === "kn"
                            ? "ಇಂದಿನ ಪರಿಶೀಲನೆ ಮುಗಿದಿದೆ"
                            : "Today's check-in saved"}
                      </span>
                    </div>
                    <div className="text-xs text-[var(--mhc-ink-secondary)]">
                      {language === "hi"
                        ? "बदलने के लिए टैप करें"
                        : language === "kn"
                          ? "ಬದಲಾಯಿಸಲು ಟ್ಯಾಪ್ ಮಾಡಿ"
                          : "Tap Check-In anytime to update"}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <span className="text-3xl" aria-hidden="true">
                    🌼
                  </span>
                  <div>
                    <div className="text-sm font-semibold text-[var(--mhc-ink)]">
                      {language === "hi"
                        ? "आज आपने मन की बात नहीं लिखी"
                        : language === "kn"
                          ? "ಇಂದಿನ ಪರಿಶೀಲನೆ ಬಾಕಿ ಇದೆ"
                          : "How are you feeling today?"}
                    </div>
                    <div className="text-xs text-[var(--mhc-ink-secondary)]">
                      {language === "hi"
                        ? "सिर्फ इमोजी दबाएं, लिखना ज़रूरी नहीं"
                        : language === "kn"
                          ? "ಬರೆಯಬೇಕಿಲ್ಲ, ಚಿತ್ರವನ್ನು ಟ್ಯಾಪ್ ಮಾಡಿ"
                          : "Just tap emojis — no typing needed"}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* This Week Calendar Strip (Mon–Sun with real per-date mood & nutrition) */}
      <section className="mhc-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold text-[var(--mhc-ink)] flex items-center gap-2">
              <CalendarDays className="w-5 h-5 text-[#1F7A6C] shrink-0" />
              <span>
                {language === "hi"
                  ? "इस सप्ताह का स्वास्थ्य कैलेंडर"
                  : language === "kn"
                    ? "ಈ ವಾರದ ಆರೋಗ್ಯ ಕ್ಯಾಲೆಂಡರ್"
                    : "This Week Calendar"}
              </span>
            </h2>
            <p className="text-sm text-[var(--mhc-ink-secondary)] mt-0.5">
              {language === "hi"
                ? "किसी भी तारीख पर टैप करके उस दिन का खाना और मूड देखें या अपडेट करें।"
                : language === "kn"
                  ? "ಆ ದಿನಾಂಕದ ಆಹಾರ ಮತ್ತು ಮನಸ್ಥಿತಿಯನ್ನು ನೋಡಲು ದಿನಾಂಕವನ್ನು ಒತ್ತಿ."
                  : "Tap any date below to view or log food, water, and mood for that specific day."}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate("progress")}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#F7F3EE] hover:bg-[#EFE8DF] border border-[#E6DFD5] text-xs font-bold text-[#1F7A6C] whitespace-nowrap self-start sm:self-auto cursor-pointer"
          >
            {language === "hi"
              ? "पूरा मासिक कैलेंडर →"
              : language === "kn"
                ? "ಪೂರ್ಣ ತಿಂಗಳ ಕ್ಯಾಲೆಂಡರ್ →"
                : "Full Month Calendar →"}
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {thisWeekDays.map((day) => {
            const hasAppt = Boolean(day.appt);
            const disabled = day.isFuture && !hasAppt;
            const toneClass = day.isToday
              ? "bg-[#1F7A6C] text-white border-[#1F7A6C] shadow-xs"
              : day.appt?.status === "missed"
                ? "bg-[#FEF3C7] text-[var(--mhc-ink)] border-[#F59E0B] hover:border-[#B45309]"
                : day.appt?.status === "upcoming"
                  ? "bg-[#F0FDFA] text-[var(--mhc-ink)] border-[#0F766E] hover:bg-[#CCFBF1]/40"
                  : day.isFuture
                    ? "bg-[#F9F7F3] text-[var(--mhc-ink-muted)] border-[#EAE5DC] opacity-65"
                    : day.scorePct !== null
                      ? "bg-[#F7F3EE] text-[var(--mhc-ink)] border-[#E2DAD0] hover:border-[#1F7A6C]"
                      : "bg-white text-[var(--mhc-ink)] border-dashed border-[#D8D1C7] hover:border-[#1F7A6C]";

            return (
              <button
                key={day.iso}
                type="button"
                disabled={disabled}
                onClick={() => {
                  if (day.appt && day.isFuture) {
                    onNavigate("appointments");
                    return;
                  }
                  onSelectDate(day.iso);
                  onNavigate(day.scorePct !== null ? "food_summary" : "checkin");
                }}
                aria-current={day.isToday ? "date" : undefined}
                className={`min-h-[108px] p-3 rounded-2xl border text-left flex flex-col justify-between gap-2 transition-colors ${
                  disabled ? "cursor-not-allowed" : "cursor-pointer"
                } ${toneClass}`}
              >
                <div className="flex items-start justify-between gap-1.5 w-full">
                  <div>
                    <div
                      className={`text-xs font-bold ${
                        day.isToday ? "text-white" : "text-[var(--mhc-ink)]"
                      }`}
                    >
                      {day.weekday}
                    </div>
                    <div
                      className={`text-[11px] font-medium tabular-nums ${
                        day.isToday ? "text-[#D9F3EE]" : "text-[var(--mhc-ink-secondary)]"
                      }`}
                    >
                      {day.shortDate}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    {day.appt && (
                      <span
                        className="text-sm leading-none"
                        title={getAppointmentTypeMeta(day.appt.type).label.en}
                        aria-hidden="true"
                      >
                        {getAppointmentTypeMeta(day.appt.type).emoji}
                      </span>
                    )}
                    {day.mood && (
                      <span className="text-lg leading-none" aria-hidden="true">
                        {day.mood.moodEmoji}
                      </span>
                    )}
                  </div>
                </div>

                {day.appt ? (
                  <div
                    className={`text-[11px] font-bold truncate ${
                      day.isToday
                        ? "text-[#CCFBF1]"
                        : day.appt.status === "missed"
                          ? "text-[#B45309]"
                          : "text-[#0F766E]"
                    }`}
                  >
                    {day.appt.status === "missed"
                      ? language === "hi"
                        ? "भेंट छूटी"
                        : language === "kn"
                          ? "ಭೇಟಿ ತಪ್ಪಿದೆ"
                          : "Missed visit"
                      : `${day.appt.time}`}
                  </div>
                ) : day.scorePct !== null && day.nut ? (
                  <div
                    className={`text-xs font-bold tabular-nums ${
                      day.isToday
                        ? "text-[#D9F3EE]"
                        : day.scorePct >= 70
                          ? "text-[#15803D]"
                          : "text-[#B45309]"
                    }`}
                  >
                    {day.scorePct}% · 💧 {day.nut.waterGlasses}/8
                  </div>
                ) : (
                  <div
                    className={`text-xs ${
                      day.isToday ? "text-[#D9F3EE]" : "text-[var(--mhc-ink-muted)]"
                    }`}
                  >
                    {day.isFuture
                      ? language === "hi"
                        ? "आगे"
                        : language === "kn"
                          ? "ಮುಂದೆ"
                          : "Upcoming"
                      : language === "hi"
                        ? "डेटा नहीं"
                        : language === "kn"
                          ? "ಡೇಟಾ ಇಲ್ಲ"
                          : "No data"}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Big Touch Quick Access Grid (9 even cards -> 3x3 on md/lg) */}
      <section className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => onNavigate("appointments")}
          className="mhc-card p-5 min-h-[120px] flex flex-col items-start justify-between gap-3 text-left hover:border-[var(--mhc-primary)] transition-colors cursor-pointer"
        >
          <div className="w-12 h-12 rounded-2xl bg-[#F0FDFA] text-[#0F766E] flex items-center justify-center">
            <Stethoscope className="w-6 h-6" />
          </div>
          <div>
            <div className="text-lg font-bold text-[var(--mhc-ink)]">
              {UI_COPY.nav.appointments[language]}
            </div>
            <div className="text-sm text-[var(--mhc-ink-secondary)]">
              {language === "hi"
                ? "डॉक्टर से मिलने का समय"
                : language === "kn"
                  ? "ವೈದ್ಯರ ಭೇಟಿ ಮತ್ತು ಬುಕಿಂಗ್"
                  : "Doctor visits & booking"}
            </div>
          </div>
        </button>
        <button
          type="button"
          onClick={() => onNavigate("checkin")}
          className="mhc-card p-5 min-h-[120px] flex flex-col items-start justify-between gap-3 text-left hover:border-[var(--mhc-primary)] transition-colors cursor-pointer"
        >
          <div className="w-12 h-12 rounded-2xl bg-[var(--mhc-primary-soft)] text-[var(--mhc-primary)] flex items-center justify-center">
            <SmilePlus className="w-6 h-6" />
          </div>
          <div>
            <div className="text-lg font-bold text-[var(--mhc-ink)]">
              {UI_COPY.nav.checkin[language]}
            </div>
            <div className="text-sm text-[var(--mhc-ink-secondary)]">
              {language === "hi" ? "मूड और जाँच" : language === "kn" ? "ಮನಸ್ಸು ಮತ್ತು ಆಹಾರ" : "Mood & check-in"}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("nutrition")}
          className="mhc-card p-5 min-h-[120px] flex flex-col items-start justify-between gap-3 text-left hover:border-[var(--mhc-primary)] transition-colors cursor-pointer"
        >
          <div className="w-12 h-12 rounded-2xl bg-[#D9F3EE] text-[#1F7A6C] flex items-center justify-center">
            <Utensils className="w-6 h-6" />
          </div>
          <div>
            <div className="text-lg font-bold text-[var(--mhc-ink)]">
              {UI_COPY.nav.nutrition[language]}
            </div>
            <div className="text-sm text-[var(--mhc-ink-secondary)]">
              {language === "hi" ? "खाना, पानी, गोली" : language === "kn" ? "ಆಹಾರ ಮತ್ತು ನೀರು" : "Food, water & pills"}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("food_summary")}
          className="mhc-card p-5 min-h-[120px] flex flex-col items-start justify-between gap-3 text-left hover:border-[var(--mhc-primary)] transition-colors cursor-pointer"
        >
          <div className="w-12 h-12 rounded-2xl bg-[#F0FDFA] text-[#1F7A6C] flex items-center justify-center">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <div className="text-lg font-bold text-[var(--mhc-ink)]">
              {language === "hi"
                ? "आज का सारांश"
                : language === "kn"
                  ? "ಇಂದಿನ ಸಾರಾಂಶ"
                  : "Food Summary"}
            </div>
            <div className="text-sm text-[var(--mhc-ink-secondary)]">
              {language === "hi"
                ? "स्कोर और PDF रिपोर्ट"
                : language === "kn"
                  ? "ಸ್ಕೋರ್ ಮತ್ತು PDF ವರದಿ"
                  : "Day score & PDF report"}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("stage_nutrition")}
          className="mhc-card p-5 min-h-[120px] flex flex-col items-start justify-between gap-3 text-left hover:border-[var(--mhc-primary)] transition-colors cursor-pointer"
        >
          <div className="w-12 h-12 rounded-2xl bg-[#DCFCE7] text-[#15803D] flex items-center justify-center">
            <Target className="w-6 h-6" />
          </div>
          <div>
            <div className="text-lg font-bold text-[var(--mhc-ink)]">
              {language === "hi" ? "पोषण लक्ष्य" : language === "kn" ? "ಪೋಷಣೆ ಗುರಿ" : "Stage Needs"}
            </div>
            <div className="text-sm text-[var(--mhc-ink-secondary)]">
              {language === "hi"
                ? `सप्ताह ${woman.pregnancyWeek} के लक्ष्य`
                : language === "kn"
                  ? `ವಾರ ${woman.pregnancyWeek} ಗುರಿ`
                  : `Week ${woman.pregnancyWeek} targets`}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("progress")}
          className="mhc-card p-5 min-h-[120px] flex flex-col items-start justify-between gap-3 text-left hover:border-[var(--mhc-primary)] transition-colors cursor-pointer"
        >
          <div className="w-12 h-12 rounded-2xl bg-[var(--mhc-good-bg)] text-[var(--mhc-good)] flex items-center justify-center">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div>
            <div className="text-lg font-bold text-[var(--mhc-ink)]">
              {UI_COPY.nav.progress[language]}
            </div>
            <div className="text-sm text-[var(--mhc-ink-secondary)]">
              {language === "hi" ? "सप्ताह और बदलाव" : language === "kn" ? "ವಾರದ ಹಂತಗಳು" : "Mood & milestones"}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("asha")}
          className="mhc-card p-5 min-h-[120px] flex flex-col items-start justify-between gap-3 text-left hover:border-[var(--mhc-primary)] transition-colors cursor-pointer"
        >
          <div className="w-12 h-12 rounded-2xl bg-[var(--mhc-warm-bg)] text-[var(--mhc-warm)] flex items-center justify-center">
            <PhoneCall className="w-6 h-6" />
          </div>
          <div>
            <div className="text-lg font-bold text-[var(--mhc-ink)]">
              {UI_COPY.talkToAsha[language]}
            </div>
            <div className="text-sm text-[var(--mhc-ink-secondary)]">
              {hasConfiguredAsha
                ? asha.name
                : language === "hi"
                  ? "विवरण दर्ज करें"
                  : language === "kn"
                    ? "ವಿವರ ನಮೂದಿಸಿ"
                    : "Enter ASHA details"}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            onOpenMealPlanning
              ? onOpenMealPlanning("today")
              : onNavigate("meal_planning")
          }
          className="mhc-card p-5 min-h-[120px] flex flex-col items-start justify-between gap-3 text-left hover:border-[var(--mhc-primary)] transition-colors cursor-pointer"
        >
          <div className="w-12 h-12 rounded-2xl bg-[#F7F3EE] text-[#1F7A6C] flex items-center justify-center">
            <CalendarDays className="w-6 h-6" />
          </div>
          <div>
            <div className="text-lg font-bold text-[var(--mhc-ink)]">
              {language === "hi"
                ? "भोजन योजना"
                : language === "kn"
                  ? "ಊಟದ ಯೋಜನೆ"
                  : "Meal Plan"}
            </div>
            <div className="text-sm text-[var(--mhc-ink-secondary)]">
              {language === "hi"
                ? "आज और इस सप्ताह का डाइट"
                : language === "kn"
                  ? "ದಿನ ಮತ್ತು ವಾರದ ಡಯಟ್"
                  : "Weekly plan & recipes"}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            onOpenMealPlanning
              ? onOpenMealPlanning("safety")
              : onNavigate("meal_planning")
          }
          className="mhc-card p-5 min-h-[120px] flex flex-col items-start justify-between gap-3 text-left hover:border-[var(--mhc-primary)] transition-colors cursor-pointer"
        >
          <div className="w-12 h-12 rounded-2xl bg-[#DCFCE7] text-[#15803D] flex items-center justify-center">
            <SearchCheck className="w-6 h-6" />
          </div>
          <div>
            <div className="text-lg font-bold text-[var(--mhc-ink)]">
              {language === "hi"
                ? "क्या खा सकती हूँ?"
                : language === "kn"
                  ? "ಇದನ್ನು ತಿನ್ನಬಹುದೇ?"
                  : "Can I Eat?"}
            </div>
            <div className="text-sm text-[var(--mhc-ink-secondary)]">
              {language === "hi"
                ? "सुरक्षित भोजन जांचें"
                : language === "kn"
                  ? "ಆಹಾರ ಸುರಕ್ಷತೆ ಪರಿಶೀಲಿಸಿ"
                  : "Food safety checker"}
            </div>
          </div>
        </button>
      </section>
    </div>
  );
}
