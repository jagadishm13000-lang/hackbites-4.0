import {
  CalendarDays,
  CheckCircle2,
  Droplets,
  HeartHandshake,
  Sparkles,
} from "lucide-react";
import { useMemo } from "react";
import type {
  AppLanguage,
  MoodCheckIn,
  NutritionLog,
  PortalTab,
  PregnantWoman,
  RiskFlag,
} from "../types/maternal";
import { getLocalIsoDate } from "../utils/mealPlanner";
import { computeTodayDayScorePct, hasAnyLoggedData } from "../utils/nutritionReport";
import { getStageTargets } from "../utils/stageNutrition";
import {
  MonthCalendarCard,
  formatReadableDate,
  formatShortCalendarDate,
} from "./MonthCalendarCard";
import { SpeakButton } from "./SpeakButton";

interface MyProgressScreenProps {
  woman: PregnantWoman;
  language: AppLanguage;
  selectedDate: string;
  onSelectDate: (isoDate: string) => void;
  moodLogs: MoodCheckIn[];
  nutritionLogs: NutritionLog[];
  gentleFlags: RiskFlag[];
  onNavigate?: (tab: PortalTab) => void;
}

function getTrafficLightForMood(
  emoji: MoodCheckIn["moodEmoji"],
  flagged: boolean,
  lang: AppLanguage
) {
  if (emoji === "😢" || flagged) {
    return {
      bg: "bg-[var(--mhc-care-bg)]",
      border: "border-[var(--mhc-care-border)]",
      dot: "bg-[var(--mhc-care)]",
      text: "text-[var(--mhc-care)]",
      label: {
        en: "Extra care",
        hi: "सहयोग की ज़रूरत",
        kn: "ಹೆಚ್ಚಿನ ಆರೈಕೆ",
      }[lang],
    };
  }
  if (emoji === "😴" || emoji === "😟") {
    return {
      bg: "bg-[var(--mhc-warm-bg)]",
      border: "border-[var(--mhc-warm-border)]",
      dot: "bg-[var(--mhc-warm)]",
      text: "text-[var(--mhc-warm)]",
      label: {
        en: "Rest day",
        hi: "आराम का दिन",
        kn: "ವಿಶ್ರಾಂತಿ ದಿನ",
      }[lang],
    };
  }
  return {
    bg: "bg-[var(--mhc-good-bg)]",
    border: "border-[var(--mhc-good-border)]",
    dot: "bg-[var(--mhc-good)]",
    text: "text-[var(--mhc-good)]",
    label: {
      en: "Doing well",
      hi: "अच्छा महसूस",
      kn: "ಚೆನ್ನಾಗಿದೆ",
    }[lang],
  };
}

function formatWeekdayLabel(isoDate: string, todayIso: string, lang: AppLanguage): string {
  if (isoDate === todayIso) {
    return lang === "hi" ? "आज" : lang === "kn" ? "ಇಂದು" : "Today";
  }
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString("en-US", { weekday: "short" });
}

function addDaysIso(baseDate: Date, deltaDays: number): string {
  const d = new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate() + deltaDays
  );
  return getLocalIsoDate(d);
}

export function MyProgressScreen({
  woman,
  language,
  selectedDate,
  onSelectDate,
  moodLogs,
  nutritionLogs,
  gentleFlags,
  onNavigate,
}: MyProgressScreenProps) {
  const todayDate = new Date();
  const todayIso = getLocalIsoDate(todayDate);
  const targets = getStageTargets(woman.pregnancyWeek, woman.stage);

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

  const last7CalendarDates = useMemo(() => {
    return Array.from({ length: 7 }).map((_, idx) => {
      const offset = idx - 6;
      const d = new Date(
        todayDate.getFullYear(),
        todayDate.getMonth(),
        todayDate.getDate() + offset
      );
      return getLocalIsoDate(d);
    });
  }, [todayIso]);

  const selectedMood = moodByDate.get(selectedDate);
  const selectedNutrition = nutritionByDate.get(selectedDate);
  const selectedHasNutrition = hasAnyLoggedData(selectedNutrition);
  const selectedScorePct =
    selectedHasNutrition && selectedNutrition
      ? computeTodayDayScorePct(selectedNutrition, targets)
      : null;

  const milestoneDateRanges = useMemo(() => {
    const due = new Date(`${woman.dueDate}T00:00:00`);
    if (Number.isNaN(due.getTime())) {
      return {
        t1: "",
        t2: "",
        t3: "",
        pp: "",
      };
    }
    const lmp = new Date(due.getFullYear(), due.getMonth(), due.getDate() - 280);
    return {
      t1: `${formatShortCalendarDate(getLocalIsoDate(lmp))} – ${formatShortCalendarDate(addDaysIso(lmp, 90))}`,
      t2: `${formatShortCalendarDate(addDaysIso(lmp, 91))} – ${formatShortCalendarDate(addDaysIso(lmp, 188))}`,
      t3: `${formatShortCalendarDate(addDaysIso(lmp, 189))} – ${formatShortCalendarDate(woman.dueDate)}`,
      pp: `From ${formatShortCalendarDate(woman.dueDate)}`,
    };
  }, [woman.dueDate]);

  const milestones = [
    {
      id: "trimester_1",
      emoji: "🌱",
      weeks: "1 – 13",
      dateRange: milestoneDateRanges.t1,
      title: { en: "Early Growth", hi: "शुरुआती बढ़त", kn: "ಆರಂಭಿಕ ಬೆಳವಣಿಗೆ" },
      desc: {
        en: "Tiny heart starts beating; folic acid helps baby grow.",
        hi: "नन्हा दिल धड़कना शुरू करता है।",
        kn: "ಪುಟ್ಟ ಹೃದಯ ಬಡಿಯಲು ಪ್ರಾರಂಭಿಸುತ್ತದೆ.",
      },
      reached: true,
    },
    {
      id: "trimester_2",
      emoji: "🌽",
      weeks: "14 – 27",
      dateRange: milestoneDateRanges.t2,
      title: { en: "Hearing & Kicks", hi: "सुनना और हलचल", kn: "ಕೇಳುವಿಕೆ ಮತ್ತು ಒದೆತ" },
      desc: {
        en: "Baby hears your voice and starts gentle kicks.",
        hi: "शिशु आपकी आवाज़ सुनता और हलचल करता है।",
        kn: "ಮಗು ನಿಮ್ಮ ಧ್ವನಿಯನ್ನು ಕೇಳಿ ಚಲಿಸುತ್ತದೆ.",
      },
      reached:
        woman.stage === "trimester_2" ||
        woman.stage === "trimester_3" ||
        woman.stage === "postpartum" ||
        woman.pregnancyWeek >= 14,
    },
    {
      id: "trimester_3",
      emoji: "🥥",
      weeks: "28 – 40",
      dateRange: milestoneDateRanges.t3,
      title: { en: "Getting Strong", hi: "मज़बूत और तैयार", kn: "ಬಲವಾಗುವುದು" },
      desc: {
        en: "Baby gains healthy weight; pack hospital bag.",
        hi: "शिशु का वज़न बढ़ता है; अस्पताल का बैग तैयार रखें।",
        kn: "ಮಗು ಆರೋಗ್ಯಕರ ತೂಕ ಪಡೆಯುತ್ತದೆ.",
      },
      reached:
        woman.stage === "trimester_3" ||
        woman.stage === "postpartum" ||
        woman.pregnancyWeek >= 28,
    },
    {
      id: "postpartum",
      emoji: "🤱",
      weeks: "After Birth",
      dateRange: milestoneDateRanges.pp,
      title: { en: "Baby & Mother Care", hi: "माँ और शिशु की देखभाल", kn: "ತಾಯಿ ಮತ್ತು ಮಗುವಿನ ಆರೈಕೆ" },
      desc: {
        en: "Warm rest, nourishing meals, and gentle support.",
        hi: "पूरा आराम, पौष्टिक भोजन और परिवार का साथ।",
        kn: "ಬೆಚ್ಚಗಿನ ವಿಶ್ರಾಂತಿ ಮತ್ತು ಪೌಷ್ಟಿಕ ಆಹಾರ.",
      },
      reached: woman.stage === "postpartum",
    },
  ];

  const progressSummarySpeech =
    language === "hi"
      ? `आप अभी सप्ताह ${woman.pregnancyWeek} में हैं। कैलेंडर में किसी भी तारीख पर टैप करके उस दिन का मूड और पोषण देख सकती हैं।`
      : language === "kn"
        ? `ನೀವು ಈಗ ವಾರ ${woman.pregnancyWeek} ರಲ್ಲಿ ಇದ್ದೀರಿ. ಕ್ಯಾಲೆಂಡರ್‌ನಲ್ಲಿ ದಿನಾಂಕ ಒತ್ತಿ ಆ ದಿನದ ವಿವರ ನೋಡಬಹುದು.`
        : `You are at week ${woman.pregnancyWeek}. Tap any calendar date to view your mood, water, and meals recorded for that specific day.`;

  return (
    <div className="space-y-6 pb-8">
      <div className="mhc-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-[var(--mhc-ink)]">
            {language === "hi"
              ? "मेरी प्रगति और कैलेंडर"
              : language === "kn"
                ? "ನನ್ನ ಪ್ರಗತಿ ಮತ್ತು ಕ್ಯಾಲೆಂಡರ್"
                : "My Progress & Calendar"}
          </h1>
          <p className="text-base text-[var(--mhc-ink-secondary)] mt-1">
            {language === "hi"
              ? "हर तारीख के हिसाब से मूड, पानी और गर्भावस्था के पड़ाव देखें।"
              : language === "kn"
                ? "ಪ್ರತಿ ದಿನಾಂಕದ ಮನಸ್ಥಿತಿ, ನೀರು ಮತ್ತು ಗರ್ಭಾವಸ್ಥೆಯ ಹಂತಗಳನ್ನು ನೋಡಿ."
                : "Your mood, food, and pregnancy milestones synced to exact calendar dates."}
          </p>
        </div>
        <SpeakButton text={progressSummarySpeech} language={language} />
      </div>

      {/* Traffic-Light Legend */}
      <div className="mhc-card p-4 flex flex-wrap items-center gap-6 text-sm font-medium text-[var(--mhc-ink)]">
        <div className="flex items-center gap-2">
          <span className="w-4 h-4 rounded-full bg-[var(--mhc-good)] shrink-0" />
          <span>
            {language === "hi" ? "अच्छा दिन" : language === "kn" ? "ಚೆನ್ನಾಗಿದೆ" : "Green · Feeling good"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-4 h-4 rounded-full bg-[var(--mhc-warm)] shrink-0" />
          <span>
            {language === "hi" ? "आराम की ज़रूरत" : language === "kn" ? "ವಿಶ್ರಾಂತಿ ಬೇಕು" : "Amber · Need extra rest"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-4 h-4 rounded-full bg-[var(--mhc-care)] shrink-0" />
          <span>
            {language === "hi" ? "बात करें / सहारा लें" : language === "kn" ? "ಸಹಾಯ ಪಡೆಯಿರಿ" : "Pink · Talk with ASHA"}
          </span>
        </div>
      </div>

      {/* Interactive Monthly Calendar + Selected Date Snapshot */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 mhc-card p-5 sm:p-6">
          <MonthCalendarCard
            woman={woman}
            selectedDate={selectedDate}
            onSelectDate={onSelectDate}
            nutritionLogs={nutritionLogs}
            moodLogs={moodLogs}
            language={language}
            disableFuture
            title={
              language === "hi"
                ? "मासिक स्वास्थ्य कैलेंडर"
                : language === "kn"
                  ? "ತಿಂಗಳ ಆರೋಗ್ಯ ಕ್ಯಾಲೆಂಡರ್"
                  : "Health Calendar"
            }
          />
        </div>

        <div className="lg:col-span-5 mhc-card p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-center gap-2.5 text-[#1F7A6C]">
              <CalendarDays className="w-5 h-5 shrink-0" />
              <div>
                <div className="text-xs font-bold uppercase tracking-wide">
                  {language === "hi"
                    ? "चुनी हुई तारीख का रिकॉर्ड"
                    : language === "kn"
                      ? "ಆಯ್ಕೆ ಮಾಡಿದ ದಿನಾಂಕದ ಮಾಹಿತಿ"
                      : "Selected Date Record"}
                </div>
                <h2 className="text-xl font-bold text-[var(--mhc-ink)]">
                  {formatReadableDate(selectedDate, language)}
                </h2>
              </div>
            </div>

            {/* Mood on selected date */}
            <div className="p-4 rounded-2xl bg-[#F7F3EE] border border-[#E6DFD5]">
              <div className="text-xs font-semibold text-[var(--mhc-ink-secondary)]">
                {language === "hi" ? "मूड जाँच" : language === "kn" ? "ಮನಸ್ಥಿತಿ" : "Mood Check-In"}
              </div>
              {selectedMood ? (
                <div className="flex items-center justify-between gap-3 mt-1.5">
                  <div className="flex items-center gap-3">
                    <span className="text-3xl leading-none" aria-hidden="true">
                      {selectedMood.moodEmoji}
                    </span>
                    <div>
                      <div className="font-bold text-base text-[var(--mhc-ink)]">
                        {
                          getTrafficLightForMood(
                            selectedMood.moodEmoji,
                            selectedMood.flaggedForFollowup,
                            language
                          ).label
                        }
                      </div>
                      <div className="text-xs text-[var(--mhc-ink-secondary)]">
                        {selectedMood.flaggedForFollowup
                          ? language === "hi"
                            ? "आशा दीदी को फ़ॉलो-अप के लिए साझा किया"
                            : language === "kn"
                              ? "ಆಶಾ ಜೊತೆ ಹಂಚಿಕೊಳ್ಳಲಾಗಿದೆ"
                              : "Shared for gentle ASHA check-in"
                          : language === "hi"
                            ? "मूड सहेजा गया"
                            : language === "kn"
                              ? "ದಾಖಲಾಗಿದೆ"
                              : "Logged on this date"}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-[var(--mhc-ink-muted)] mt-1">
                  {language === "hi"
                    ? "इस तारीख पर मूड दर्ज नहीं है।"
                    : language === "kn"
                      ? "ಈ ದಿನಾಂಕಕ್ಕೆ ಮನಸ್ಥಿತಿ ದಾಖಲಾಗಿಲ್ಲ."
                      : "No mood check-in logged on this date."}
                </p>
              )}
            </div>

            {/* Nutrition & Water on selected date */}
            <div className="p-4 rounded-2xl bg-[#F7F3EE] border border-[#E6DFD5] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--mhc-ink-secondary)]">
                  {language === "hi" ? "पोषण और पानी" : language === "kn" ? "ಪೋಷಣೆ ಮತ್ತು ನೀರು" : "Nutrition & Water"}
                </span>
                {selectedScorePct !== null && (
                  <span
                    className={`text-sm font-bold tabular-nums ${
                      selectedScorePct >= 70 ? "text-[#15803D]" : "text-[#B45309]"
                    }`}
                  >
                    {selectedScorePct}%
                  </span>
                )}
              </div>

              {selectedHasNutrition && selectedNutrition ? (
                <div className="space-y-1.5">
                  <div className="text-sm font-semibold text-[var(--mhc-ink)] tabular-nums">
                    💧 {selectedNutrition.waterGlasses}/8 · 💊{" "}
                    {selectedNutrition.ironTaken ? "Iron ✓" : "Iron —"} · 🩸{" "}
                    {selectedNutrition.calciumTaken ? "Calcium ✓" : "Calcium —"}
                  </div>
                  <div className="text-xs text-[var(--mhc-ink-secondary)] tabular-nums">
                    🍊 {selectedNutrition.fruits} · 🥬 {selectedNutrition.greens} · 🥚{" "}
                    {selectedNutrition.protein} · 🍚 {selectedNutrition.grains} · 🥛{" "}
                    {selectedNutrition.dairy} · 🥜 {selectedNutrition.nuts}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-[var(--mhc-ink-muted)]">
                  {language === "hi"
                    ? "इस तारीख के लिए भोजन दर्ज नहीं है।"
                    : language === "kn"
                      ? "ಈ ದಿನಾಂಕಕ್ಕೆ ಆಹಾರ ದಾಖಲಾಗಿಲ್ಲ."
                      : "No food entries logged on this date."}
                </p>
              )}
            </div>
          </div>

          {onNavigate && (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate("checkin")}
                className="min-h-[44px] px-3 py-2.5 rounded-xl bg-[#1F7A6C] hover:bg-[#176357] text-white text-xs font-bold cursor-pointer"
              >
                {language === "hi"
                  ? "इस दिन की जाँच खोलें"
                  : language === "kn"
                    ? "ಈ ದಿನದ ಪರಿಶೀಲನೆ"
                    : "Edit Check-In"}
              </button>
              <button
                type="button"
                onClick={() => onNavigate("food_summary")}
                className="min-h-[44px] px-3 py-2.5 rounded-xl bg-[#F0FDFA] border border-[#1F7A6C] text-[#1F7A6C] text-xs font-bold cursor-pointer"
              >
                {language === "hi"
                  ? "भोजन सारांश देखें"
                  : language === "kn"
                    ? "ಆಹಾರ ಸಾರಾಂಶ ನೋಡಿ"
                    : "Open Food Summary"}
              </button>
            </div>
          )}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Mood Timeline (Exact Last 7 Calendar Days) */}
        <section className="lg:col-span-7 mhc-card p-6 space-y-4">
          <h2 className="text-xl font-bold text-[var(--mhc-ink)]">
            {language === "hi"
              ? "पिछले 7 दिनों का मूड"
              : language === "kn"
                ? "ಕಳೆದ 7 ದಿನಗಳ ಮನಸ್ಥಿತಿ"
                : "Last 7 Calendar Days · Mood"}
          </h2>

          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-3">
            {last7CalendarDates.map((isoDate) => {
              const entry = moodByDate.get(isoDate);
              const isSelected = isoDate === selectedDate;
              const shortCal = formatShortCalendarDate(isoDate);
              const wdLabel = formatWeekdayLabel(isoDate, todayIso, language);

              if (!entry) {
                return (
                  <button
                    key={isoDate}
                    type="button"
                    onClick={() => onSelectDate(isoDate)}
                    className={`p-3 rounded-2xl border border-dashed bg-[#FAF9F6] flex flex-col items-center text-center gap-1 cursor-pointer transition-colors ${
                      isSelected
                        ? "border-[#1F7A6C] ring-2 ring-[#1F7A6C]/30"
                        : "border-[#D8D1C7] hover:border-[#1F7A6C]"
                    }`}
                  >
                    <span className="text-xs font-bold text-[var(--mhc-ink)]">{wdLabel}</span>
                    <span className="text-[11px] text-[var(--mhc-ink-muted)]">{shortCal}</span>
                    <span className="text-2xl leading-none my-1 text-[var(--mhc-ink-muted)]">—</span>
                    <span className="text-[11px] font-medium text-[var(--mhc-ink-muted)]">
                      {language === "hi" ? "डेटा नहीं" : language === "kn" ? "ಡೇಟಾ ಇಲ್ಲ" : "No data"}
                    </span>
                  </button>
                );
              }

              const tl = getTrafficLightForMood(
                entry.moodEmoji,
                entry.flaggedForFollowup,
                language
              );
              return (
                <button
                  key={isoDate}
                  type="button"
                  onClick={() => onSelectDate(isoDate)}
                  className={`p-3 rounded-2xl border ${tl.bg} ${tl.border} flex flex-col items-center text-center gap-1 cursor-pointer transition-all ${
                    isSelected ? "ring-2 ring-[#1F7A6C]" : "hover:brightness-[0.98]"
                  }`}
                >
                  <span className="text-xs font-bold text-[var(--mhc-ink)]">{wdLabel}</span>
                  <span className="text-[11px] text-[var(--mhc-ink-secondary)]">{shortCal}</span>
                  <span className="text-3xl leading-none my-1" aria-hidden="true">
                    {entry.moodEmoji}
                  </span>
                  <span className={`text-xs font-bold ${tl.text}`}>{tl.label}</span>
                </button>
              );
            })}
          </div>

          {/* Water & Food Traffic-Light Row (Exact Last 7 Calendar Days) */}
          <div className="pt-4 border-t border-[var(--mhc-border)] space-y-3">
            <h3 className="text-base font-bold text-[var(--mhc-ink)] flex items-center gap-2">
              <Droplets className="w-5 h-5 text-[var(--mhc-primary)]" />
              <span>
                {language === "hi"
                  ? "पिछले 7 दिन · पानी और पोषण"
                  : language === "kn"
                    ? "ಕಳೆದ 7 ದಿನ · ನೀರು ಮತ್ತು ಆಹಾರ"
                    : "Last 7 Calendar Days · Water & Tablets"}
              </span>
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2.5">
              {last7CalendarDates.map((isoDate) => {
                const log = nutritionByDate.get(isoDate);
                const hasLog = hasAnyLoggedData(log);
                const isSelected = isoDate === selectedDate;
                const shortCal = formatShortCalendarDate(isoDate);
                const wdLabel = formatWeekdayLabel(isoDate, todayIso, language);

                if (!hasLog || !log) {
                  return (
                    <button
                      key={isoDate}
                      type="button"
                      onClick={() => onSelectDate(isoDate)}
                      className={`p-3 rounded-xl border border-dashed bg-[#FAF9F6] text-center space-y-1 cursor-pointer ${
                        isSelected
                          ? "border-[#1F7A6C] ring-2 ring-[#1F7A6C]/30"
                          : "border-[#D8D1C7] hover:border-[#1F7A6C]"
                      }`}
                    >
                      <div className="text-xs font-bold text-[var(--mhc-ink)]">{wdLabel}</div>
                      <div className="text-[11px] text-[var(--mhc-ink-muted)]">{shortCal}</div>
                      <div className="text-xs font-medium text-[var(--mhc-ink-muted)] pt-1">
                        {language === "hi" ? "डेटा नहीं" : language === "kn" ? "ಡೇಟಾ ಇಲ್ಲ" : "No data"}
                      </div>
                    </button>
                  );
                }

                const glasses = log.waterGlasses;
                const isGreen = glasses >= 7 && log.ironTaken;
                const isAmber = glasses >= 5;
                const tone = isGreen
                  ? "bg-[var(--mhc-good-bg)] border-[var(--mhc-good-border)] text-[var(--mhc-good)]"
                  : isAmber
                    ? "bg-[var(--mhc-warm-bg)] border-[var(--mhc-warm-border)] text-[var(--mhc-warm)]"
                    : "bg-[var(--mhc-care-bg)] border-[var(--mhc-care-border)] text-[var(--mhc-care)]";

                return (
                  <button
                    key={isoDate}
                    type="button"
                    onClick={() => onSelectDate(isoDate)}
                    className={`p-3 rounded-xl border text-center space-y-1 cursor-pointer ${tone} ${
                      isSelected ? "ring-2 ring-[#1F7A6C]" : ""
                    }`}
                  >
                    <div className="text-xs font-bold text-[var(--mhc-ink)]">{wdLabel}</div>
                    <div className="text-[11px] text-[var(--mhc-ink-secondary)]">{shortCal}</div>
                    <div className="text-base font-bold tabular-nums">💧 {glasses}/8</div>
                    <div className="text-xs font-medium">
                      {log.ironTaken ? "💊 ✓" : "💊 —"} {log.calciumTaken ? "🩸 ✓" : ""}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Pregnancy Milestones with Calendar Date Windows & Gentle Nudges */}
        <section className="lg:col-span-5 space-y-6">
          <div className="mhc-card p-6 space-y-4">
            <h2 className="text-xl font-bold text-[var(--mhc-ink)] flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[var(--mhc-primary)] shrink-0" />
              <span>
                {language === "hi"
                  ? "गर्भावस्था के पड़ाव और तारीखें"
                  : language === "kn"
                    ? "ಗರ್ಭಾವಸ್ಥೆಯ ಹಂತಗಳು ಮತ್ತು ದಿನಾಂಕ"
                    : "Your Milestones & Dates"}
              </span>
            </h2>

            <div className="space-y-3">
              {milestones.map((m) => {
                const isCurrent = m.id === woman.stage;
                return (
                  <div
                    key={m.id}
                    className={`p-4 rounded-2xl border flex items-start gap-3.5 ${
                      isCurrent
                        ? "bg-[var(--mhc-primary-tint)] border-[var(--mhc-primary)]"
                        : m.reached
                          ? "bg-[var(--mhc-good-bg)] border-[var(--mhc-good-border)]"
                          : "bg-[var(--mhc-canvas)] border-[var(--mhc-border)]"
                    }`}
                  >
                    <span className="text-3xl leading-none shrink-0" aria-hidden="true">
                      {m.emoji}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-base text-[var(--mhc-ink)]">
                          {m.title[language]}
                        </span>
                        <span className="text-xs font-semibold text-[var(--mhc-ink-secondary)] tabular-nums whitespace-nowrap">
                          {m.weeks}
                        </span>
                      </div>
                      {m.dateRange && (
                        <div className="text-xs font-semibold text-[#1F7A6C] mt-0.5">
                          📅 {m.dateRange}
                        </div>
                      )}
                      <p className="text-sm text-[var(--mhc-ink-secondary)] mt-0.5">
                        {m.desc[language]}
                      </p>
                    </div>
                    {m.reached && (
                      <CheckCircle2 className="w-5 h-5 text-[var(--mhc-good)] shrink-0 mt-0.5" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Gentle Nudges Only */}
          <div className="mhc-card p-6 space-y-3">
            <h2 className="text-lg font-bold text-[var(--mhc-ink)] flex items-center gap-2">
              <HeartHandshake className="w-5 h-5 text-[var(--mhc-primary)] shrink-0" />
              <span>
                {language === "hi"
                  ? "आशा दीदी के सुझाव"
                  : language === "kn"
                    ? "ಆಶಾ ಅವರಿಂದ ಕಾಳಜಿಯ ಮಾತು"
                    : "Care Notes for You"}
              </span>
            </h2>

            {gentleFlags.length === 0 ? (
              <p className="text-sm text-[var(--mhc-ink-secondary)]">
                {language === "hi"
                  ? "सब कुछ ठीक चल रहा है। ऐसे ही अपना ख्याल रखें!"
                  : language === "kn"
                    ? "ಎಲ್ಲವೂ ಚೆನ್ನಾಗಿದೆ. ಹೀಗೆಯೇ ನಿಮ್ಮ ಕಾಳಜಿ ವಹಿಸಿ!"
                    : "Everything looks steady. Keep resting well and staying hydrated."}
              </p>
            ) : (
              <div className="space-y-2.5">
                {gentleFlags.map((flag) => {
                  const text =
                    language === "hi"
                      ? flag.gentleNudgeHi || flag.gentleNudgeForMother
                      : language === "kn"
                        ? flag.gentleNudgeKn || flag.gentleNudgeForMother
                        : flag.gentleNudgeForMother;
                  return (
                    <div
                      key={flag.id}
                      className="p-3.5 rounded-xl bg-[var(--mhc-canvas)] border border-[var(--mhc-border)] text-sm text-[var(--mhc-ink)] leading-relaxed"
                    >
                      {text}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
