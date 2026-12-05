import {
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Droplets,
  TrendingUp,
  Utensils,
} from "lucide-react";
import { useMemo, useState } from "react";
import type {
  AppLanguage,
  DailyMealPlan,
  MealNutrientFocus,
  MealSlot,
  MoodCheckIn,
  NutritionLog,
  PregnantWoman,
} from "../../types/maternal";
import {
  NUTRIENT_BADGE_META,
  buildWeeklyFocus,
  computeThisVsLastWeek,
  generateDailyMealPlan,
  getLocalIsoDate,
  getRecipeById,
} from "../../utils/mealPlanner";
import { computeTodayDayScorePct, hasAnyLoggedData } from "../../utils/nutritionReport";
import { getStageTargets } from "../../utils/stageNutrition";
import {
  MonthCalendarCard,
  formatReadableDate,
  formatShortCalendarDate,
} from "../MonthCalendarCard";
import { SpeakButton } from "../SpeakButton";

interface WeeklyDietPlannerViewProps {
  woman: PregnantWoman;
  dailyMealPlan: DailyMealPlan;
  selectedDate: string;
  onSelectDate: (isoDate: string) => void;
  moodLogs: MoodCheckIn[];
  nutritionLogs: NutritionLog[];
  language: AppLanguage;
  onJumpToNutrientRecipes: (nutrient: MealNutrientFocus) => void;
  onOpenTodayMeals: () => void;
  onOpenFoodLog: () => void;
}

const SLOT_LABELS: Array<{
  slot: MealSlot;
  emoji: string;
  label: Record<AppLanguage, string>;
}> = [
  { slot: "breakfast", emoji: "🌅", label: { en: "Breakfast", hi: "नाश्ता", kn: "ಬೆಳಗಿನ ತಿಂಡಿ" } },
  { slot: "lunch", emoji: "☀️", label: { en: "Lunch", hi: "दोपहर", kn: "ಮಧ್ಯಾಹ್ನದ ಊಟ" } },
  { slot: "snack", emoji: "🍵", label: { en: "Snack", hi: "शाम का नाश्ता", kn: "ಸಂಜೆ ತಿಂಡಿ" } },
  { slot: "dinner", emoji: "🌙", label: { en: "Dinner", hi: "रात का खाना", kn: "ರಾತ್ರಿ ಊಟ" } },
];

export function WeeklyDietPlannerView({
  woman,
  dailyMealPlan,
  selectedDate,
  onSelectDate,
  moodLogs,
  nutritionLogs,
  language,
  onJumpToNutrientRecipes,
  onOpenTodayMeals,
  onOpenFoodLog,
}: WeeklyDietPlannerViewProps) {
  const todayDate = new Date();
  const todayIso = getLocalIsoDate(todayDate);
  const [weekOffset, setWeekOffset] = useState(0);
  const [calendarMode, setCalendarMode] = useState<"week" | "month">("week");

  const anchorDate = useMemo(() => {
    const d = new Date(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate());
    d.setDate(d.getDate() + weekOffset * 7);
    return d;
  }, [weekOffset]);

  const weeklyFocus = useMemo(
    () => buildWeeklyFocus(anchorDate, woman.trimester, language),
    [anchorDate, woman.trimester, language]
  );

  const targets = getStageTargets(woman.pregnancyWeek, woman.stage);

  const nutritionByDate = useMemo(() => {
    const map = new Map<string, NutritionLog>();
    for (const log of nutritionLogs) {
      map.set(log.date, log);
    }
    return map;
  }, [nutritionLogs]);

  const moodByDate = useMemo(() => {
    const map = new Map<string, MoodCheckIn>();
    for (const mood of moodLogs) {
      map.set(mood.date, mood);
    }
    return map;
  }, [moodLogs]);

  const trend = computeThisVsLastWeek(
    nutritionLogs,
    todayDate,
    woman.pregnancyWeek,
    woman.stage
  );

  const selectedPlan = useMemo(() => {
    if (selectedDate === todayIso) return dailyMealPlan;
    return generateDailyMealPlan(
      selectedDate,
      woman.pregnancyWeek,
      woman.trimester,
      woman.allergies || [],
      woman.dietaryRestrictions || []
    );
  }, [
    selectedDate,
    todayIso,
    dailyMealPlan,
    woman.pregnancyWeek,
    woman.trimester,
    woman.allergies,
    woman.dietaryRestrictions,
  ]);

  const selectedDateFocus = useMemo(() => {
    const d = new Date(`${selectedDate}T00:00:00`);
    const items = buildWeeklyFocus(
      Number.isNaN(d.getTime()) ? todayDate : d,
      woman.trimester,
      language
    );
    return items.find((i) => i.date === selectedDate) || items[0];
  }, [selectedDate, woman.trimester, language]);

  const selectedNutritionLog = nutritionByDate.get(selectedDate);
  const selectedMoodLog = moodByDate.get(selectedDate);
  const selectedHasNutrition = hasAnyLoggedData(selectedNutritionLog);
  const selectedScorePct =
    selectedHasNutrition && selectedNutritionLog
      ? computeTodayDayScorePct(selectedNutritionLog, targets)
      : null;

  const weekRangeLabel =
    weeklyFocus.length === 7
      ? `${formatShortCalendarDate(weeklyFocus[0].date)} – ${formatShortCalendarDate(weeklyFocus[6].date)}`
      : "";

  const headerTitle =
    language === "hi"
      ? "सप्ताह और मासिक पोषण कैलेंडर"
      : language === "kn"
        ? "ವಾರ ಮತ್ತು ತಿಂಗಳ ಆಹಾರ ಕ್ಯಾಲೆಂಡರ್"
        : "Weekly & Calendar Diet Plan";

  const trimesterLabel =
    woman.trimester === "postpartum"
      ? language === "hi"
        ? "प्रसव के बाद"
        : language === "kn"
          ? "ಹೆರಿಗೆಯ ನಂತರ"
          : "Postpartum"
      : language === "hi"
        ? `तिमाही ${woman.trimester}`
        : language === "kn"
          ? `${woman.trimester}ನೇ ತ್ರೈಮಾಸಿಕ`
          : `Trimester ${woman.trimester}`;

  const speakSummary = `${headerTitle}. ${formatReadableDate(selectedDate, language)}. ${selectedDateFocus.label}.`;

  const handleShiftWeek = (delta: number) => {
    const nextOffset = weekOffset + delta;
    setWeekOffset(nextOffset);
    const nextAnchor = new Date(
      todayDate.getFullYear(),
      todayDate.getMonth(),
      todayDate.getDate()
    );
    nextAnchor.setDate(nextAnchor.getDate() + nextOffset * 7);
    const nextItems = buildWeeklyFocus(nextAnchor, woman.trimester, language);
    if (nextOffset === 0) {
      onSelectDate(todayIso);
    } else if (nextItems[0]) {
      onSelectDate(nextItems[0].date);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Card with Week Controls & Month Calendar Switcher */}
      <section className="mhc-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[#1F7A6C]">
              Week {woman.pregnancyWeek} · {trimesterLabel} · {weekRangeLabel}
            </p>
            <h2 className="text-xl sm:text-2xl font-bold text-[var(--mhc-ink)] mt-0.5">
              {headerTitle}
            </h2>
            <p className="text-sm text-[var(--mhc-ink-secondary)] mt-1">
              {language === "hi"
                ? "किसी भी तारीख पर टैप करें — उस दिन का भोजन प्लान और दर्ज किया गया डेटा तुरंत देखें।"
                : language === "kn"
                  ? "ಆ ದಿನದ ಊಟದ ಯೋಜನೆ ಮತ್ತು ದಾಖಲಿಸಿದ ಆಹಾರವನ್ನು ನೋಡಲು ಯಾವುದೇ ದಿನಾಂಕ ಒತ್ತಿ."
                  : "Tap any calendar date to view that day's planned meals alongside your logged food and mood."}
            </p>
          </div>
          <SpeakButton text={speakSummary} language={language} />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => handleShiftWeek(-1)}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-[#F7F3EE] border border-[#DDD5C8] text-xs font-bold text-[var(--mhc-ink)] hover:border-[#1F7A6C] inline-flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>{language === "hi" ? "पिछला सप्ताह" : language === "kn" ? "ಹಿಂದಿನ ವಾರ" : "Prev Week"}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setWeekOffset(0);
                onSelectDate(todayIso);
              }}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#F0FDFA] border border-[#1F7A6C] text-xs font-bold text-[#1F7A6C] cursor-pointer"
            >
              {language === "hi" ? "यह सप्ताह (आज)" : language === "kn" ? "ಈ ವಾರ (ಇಂದು)" : "This Week"}
            </button>
            <button
              type="button"
              onClick={() => handleShiftWeek(1)}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-[#F7F3EE] border border-[#DDD5C8] text-xs font-bold text-[var(--mhc-ink)] hover:border-[#1F7A6C] inline-flex items-center gap-1 cursor-pointer"
            >
              <span>{language === "hi" ? "अगला सप्ताह" : language === "kn" ? "ಮುಂದಿನ ವಾರ" : "Next Week"}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F3F1EC] border border-[var(--mhc-border)]">
            <button
              type="button"
              onClick={() => setCalendarMode("week")}
              className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                calendarMode === "week"
                  ? "bg-white text-[#1F7A6C] shadow-xs"
                  : "text-[var(--mhc-ink-secondary)]"
              }`}
            >
              {language === "hi" ? "7 दिन" : language === "kn" ? "7 ದಿನ" : "Week View"}
            </button>
            <button
              type="button"
              onClick={() => setCalendarMode("month")}
              className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                calendarMode === "month"
                  ? "bg-white text-[#1F7A6C] shadow-xs"
                  : "text-[var(--mhc-ink-secondary)]"
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" />
              <span>{language === "hi" ? "महीने का कैलेंडर" : language === "kn" ? "ತಿಂಗಳ ಕ್ಯಾಲೆಂಡರ್" : "Month Calendar"}</span>
            </button>
          </div>
        </div>
      </section>

      {/* 7-Day Calendar Grid OR Full Month Calendar */}
      {calendarMode === "month" ? (
        <MonthCalendarCard
          woman={woman}
          selectedDate={selectedDate}
          onSelectDate={onSelectDate}
          nutritionLogs={nutritionLogs}
          moodLogs={moodLogs}
          language={language}
          title={language === "hi" ? "पोषण व भोजन कैलेंडर" : language === "kn" ? "ಆಹಾರ ಮತ್ತು ಪೋಷಣೆ ಕ್ಯಾಲೆಂಡರ್" : "Meal & Nutrition Calendar"}
          getDateExtra={(iso) => {
            const d = new Date(`${iso}T00:00:00`);
            const focusList = buildWeeklyFocus(d, woman.trimester, language);
            const match = focusList.find((item) => item.date === iso);
            if (!match) return undefined;
            const meta = NUTRIENT_BADGE_META[match.nutrientFocus];
            return {
              emoji: meta.emoji,
              label: meta.label[language],
            };
          }}
        />
      ) : (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
          {weeklyFocus.map((item) => {
            const isToday = item.date === todayIso;
            const isSelected = item.date === selectedDate;
            const isFuture = item.date > todayIso;
            const log = nutritionByDate.get(item.date);
            const mood = moodByDate.get(item.date);
            const hasLogged = hasAnyLoggedData(log);
            const dayScore = hasLogged && log ? computeTodayDayScorePct(log, targets) : null;
            const meta = NUTRIENT_BADGE_META[item.nutrientFocus];

            return (
              <button
                key={item.date}
                type="button"
                onClick={() => onSelectDate(item.date)}
                aria-current={isToday ? "date" : undefined}
                aria-pressed={isSelected}
                className={`min-h-[156px] p-4 rounded-2xl border text-left flex flex-col justify-between gap-3 transition-all cursor-pointer ${
                  isSelected
                    ? "bg-[#1F7A6C] text-white border-[#1F7A6C] shadow-md"
                    : isToday
                      ? "bg-[#F0FDFA] text-[var(--mhc-ink)] border-[#1F7A6C]"
                      : isFuture
                        ? "bg-[#F9F7F3] text-[var(--mhc-ink)] border-[#E6E4DD] hover:border-[#1F7A6C]"
                        : "bg-[#F7F3EE] text-[var(--mhc-ink)] border-[#E2DAD0] hover:border-[#1F7A6C]"
                }`}
              >
                <div className="flex items-start justify-between gap-2 w-full">
                  <div>
                    <div
                      className={`text-sm font-bold ${
                        isSelected ? "text-white" : "text-[var(--mhc-ink)]"
                      }`}
                    >
                      {item.day}
                    </div>
                    <div
                      className={`text-xs font-semibold tabular-nums ${
                        isSelected ? "text-[#D9F3EE]" : "text-[var(--mhc-ink-secondary)]"
                      }`}
                    >
                      {formatShortCalendarDate(item.date)}
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    {mood && (
                      <span className="text-sm leading-none" aria-hidden="true">
                        {mood.moodEmoji}
                      </span>
                    )}
                    {hasLogged && (
                      <CheckCircle2
                        className={`w-4 h-4 shrink-0 ${
                          isSelected ? "text-[#D9F3EE]" : "text-[#15803D]"
                        }`}
                        aria-label="Food logged"
                      />
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-2xl leading-none" aria-hidden="true">
                    {meta.emoji}
                  </div>
                  <div
                    className={`text-sm font-bold leading-snug ${
                      isSelected ? "text-white" : "text-[var(--mhc-ink)]"
                    }`}
                  >
                    {item.label}
                  </div>

                  {dayScore !== null && log ? (
                    <div
                      className={`text-xs font-bold tabular-nums ${
                        isSelected
                          ? "text-[#D9F3EE]"
                          : dayScore >= 70
                            ? "text-[#15803D]"
                            : "text-[#B45309]"
                      }`}
                    >
                      {dayScore}% · 💧 {log.waterGlasses}/8
                    </div>
                  ) : (
                    <div
                      className={`text-xs ${
                        isSelected ? "text-[#D9F3EE]" : "text-[var(--mhc-ink-muted)]"
                      }`}
                    >
                      {isFuture
                        ? language === "hi"
                          ? "योजना देखें"
                          : language === "kn"
                            ? "ಯೋಜನೆ ನೋಡಿ"
                            : "View day's plan"
                        : language === "hi"
                          ? "कोई डेटा नहीं"
                          : language === "kn"
                            ? "ಡೇಟಾ ಇಲ್ಲ"
                            : "No food logged"}
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </section>
      )}

      {/* Selected Specific Date Plan + Real Logged Data Detail Panel */}
      <section className="mhc-card p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-[#1F7A6C]">
              {NUTRIENT_BADGE_META[selectedDateFocus.nutrientFocus].emoji}{" "}
              {selectedDateFocus.label} · {selectedDate}
            </div>
            <h3 className="text-xl font-bold text-[var(--mhc-ink)] mt-0.5">
              {formatReadableDate(selectedDate, language)}
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                onJumpToNutrientRecipes(selectedDateFocus.nutrientFocus)
              }
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#F7F3EE] hover:bg-[#EFE8DF] border border-[#DDD5C8] text-xs font-bold text-[#1F7A6C] cursor-pointer"
            >
              {NUTRIENT_BADGE_META[selectedDateFocus.nutrientFocus].emoji}{" "}
              {language === "hi"
                ? "संबंधित व्यंजन देखें"
                : language === "kn"
                  ? "ಸಂಬಂಧಿತ ಅಡುಗೆ ನೋಡಿ"
                  : `${NUTRIENT_BADGE_META[selectedDateFocus.nutrientFocus].label.en} Recipes`}
            </button>
            {selectedDate === todayIso && (
              <button
                type="button"
                onClick={onOpenTodayMeals}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1F7A6C] text-white text-xs font-bold cursor-pointer"
              >
                {language === "hi"
                  ? "आज के भोजन पर जाएं →"
                  : language === "kn"
                    ? "ಇಂದಿನ ಊಟಕ್ಕೆ ಹೋಗಿ →"
                    : "Open Today's Meals →"}
              </button>
            )}
          </div>
        </div>

        {/* Logged Nutrition & Mood for this Specific Date */}
        <div className="p-4 rounded-2xl bg-[#F0FDFA] border border-[#CCFBF1] flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-sm font-bold text-[var(--mhc-ink)] flex flex-wrap items-center gap-2">
              <Utensils className="w-4 h-4 text-[#1F7A6C] shrink-0" />
              <span>
                {language === "hi"
                  ? `${formatShortCalendarDate(selectedDate)} को दर्ज किया गया डेटा`
                  : language === "kn"
                    ? `${formatShortCalendarDate(selectedDate)} ರಂದು ದಾಖಲಿಸಿದ ಮಾಹಿತಿ`
                    : `Logged Data on ${formatShortCalendarDate(selectedDate)}`}
              </span>
              {selectedMoodLog && (
                <span>
                  · {selectedMoodLog.moodEmoji}
                </span>
              )}
            </div>

            {selectedHasNutrition && selectedNutritionLog && selectedScorePct !== null ? (
              <p className="text-sm text-[var(--mhc-ink-secondary)] tabular-nums">
                <strong className={selectedScorePct >= 70 ? "text-[#15803D]" : "text-[#B45309]"}>
                  {selectedScorePct}%
                </strong>{" "}
                · 🍊 {selectedNutritionLog.fruits} · 🥬 {selectedNutritionLog.greens} · 🥚{" "}
                {selectedNutritionLog.protein} · 🍚 {selectedNutritionLog.grains} · 🥛{" "}
                {selectedNutritionLog.dairy} ·{" "}
                <span className="inline-flex items-center gap-1">
                  <Droplets className="w-3.5 h-3.5 text-[#1F7A6C]" />
                  {selectedNutritionLog.waterGlasses}/8
                </span>{" "}
                · 💊 {selectedNutritionLog.ironTaken ? "✓" : "—"} · 🩸{" "}
                {selectedNutritionLog.calciumTaken ? "✓" : "—"}
              </p>
            ) : (
              <p className="text-sm text-[var(--mhc-ink-secondary)]">
                {selectedDate > todayIso
                  ? language === "hi"
                    ? "आने वाले दिन की भोजन योजना नीचे दी गई है।"
                    : language === "kn"
                      ? "ಮುಂಬರುವ ದಿನದ ಊಟದ ಯೋಜನೆ ಕೆಳಗಿದೆ."
                      : "Upcoming day — suggested meal plan shown below."
                  : language === "hi"
                    ? "इस तारीख के लिए अभी कोई भोजन दर्ज नहीं है।"
                    : language === "kn"
                      ? "ಈ ದಿನಾಂಕಕ್ಕೆ ಇನ್ನೂ ಯಾವುದೇ ಆಹಾರ ದಾಖಲಾಗಿಲ್ಲ."
                      : "No food entries logged on this date yet."}
              </p>
            )}
          </div>

          {selectedDate <= todayIso && (
            <button
              type="button"
              onClick={onOpenFoodLog}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-white border border-[#1F7A6C] text-xs font-bold text-[#1F7A6C] hover:bg-[#D9F3EE]/40 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {selectedHasNutrition
                ? language === "hi"
                  ? "इस दिन का खाना बदलें →"
                  : language === "kn"
                    ? "ಈ ದಿನದ ಆಹಾರ ಬದಲಿಸಿ →"
                    : "Edit Food for Date →"
                : language === "hi"
                  ? "इस दिन का खाना लिखें →"
                  : language === "kn"
                    ? "ಈ ದಿನದ ಆಹಾರ ಸೇರಿಸಿ →"
                    : "Log Food for Date →"}
            </button>
          )}
        </div>

        {/* 4 Planned Meals for Selected Date */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {SLOT_LABELS.map(({ slot, emoji, label }) => {
            const recipe = getRecipeById(selectedPlan[slot]);
            return (
              <div
                key={slot}
                className="p-4 rounded-2xl bg-[#F7F3EE] border border-[#E6DFD5] flex flex-col justify-between gap-2"
              >
                <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#1F7A6C]">
                  <span>
                    {emoji} {label[language]}
                  </span>
                  <span className="text-[var(--mhc-ink-muted)] inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {recipe.prepMinutes}m
                  </span>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="text-2xl leading-none shrink-0" aria-hidden="true">
                    {recipe.emoji}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[var(--mhc-ink)] leading-snug">
                      {recipe.name}
                    </div>
                    <div className="text-xs text-[var(--mhc-ink-secondary)] mt-0.5 line-clamp-2">
                      {recipe.benefit}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* This Week vs Last Week Trend */}
      <section className="mhc-card p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[#D9F3EE] text-[#1F7A6C] flex items-center justify-center shrink-0">
              <TrendingUp className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[var(--mhc-ink)]">
                {language === "hi"
                  ? "इस सप्ताह बनाम पिछला सप्ताह"
                  : language === "kn"
                    ? "ಈ ವಾರ ಮತ್ತು ಕಳೆದ ವಾರ"
                    : "This Week vs Last Week"}
              </h3>
              <p className="text-sm text-[var(--mhc-ink-secondary)] mt-0.5">
                {trend.lastWeekLoggedDays === 0
                  ? language === "hi"
                    ? `इस सप्ताह अब तक ${trend.thisWeekLoggedDays} दिन दर्ज किए गए हैं।`
                    : language === "kn"
                      ? `ಈ ವಾರ ಇಲ್ಲಿಯವರೆಗೆ ${trend.thisWeekLoggedDays} ದಿನಗಳು ದಾಖಲಾಗಿವೆ.`
                      : `You have logged ${trend.thisWeekLoggedDays} day${trend.thisWeekLoggedDays === 1 ? "" : "s"} so far this week.`
                  : trend.deltaPct >= 0
                    ? language === "hi"
                      ? `बहुत बढ़िया! इस सप्ताह आपका औसत पिछले सप्ताह से +${trend.deltaPct}% बेहतर है।`
                      : language === "kn"
                        ? `ಉತ್ತಮ! ಕಳೆದ ವಾರಕ್ಕಿಂತ ಈ ವಾರ +${trend.deltaPct}% ಹೆಚ್ಚು ಪೋಷಣೆ ಇದೆ.`
                        : `Wonderful progress — your average nutrition score is +${trend.deltaPct}% vs last week.`
                    : language === "hi"
                      ? "हर दिन थोड़ा-थोड़ा जोड़ने से शरीर को अच्छी ताकत मिलती है।"
                      : language === "kn"
                        ? "ಪ್ರತಿದಿನ ಸ್ವಲ್ಪ ಪೌಷ್ಟಿಕ ಆಹಾರ ಸೇರಿಸುವುದರಿಂದ ಉತ್ತಮ ಶಕ್ತಿ ಸಿಗುತ್ತದೆ."
                        : "Every small meal counts — adding one glass of milk or greens lifts your weekly average."}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 shrink-0">
            <div className="px-4 py-3 rounded-2xl bg-[#F7F3EE] border border-[#E6DFD5] text-center">
              <div className="text-xs font-semibold text-[var(--mhc-ink-secondary)]">
                {language === "hi" ? "इस सप्ताह" : language === "kn" ? "ಈ ವಾರ" : "This Week"}
              </div>
              <div className="text-2xl font-bold text-[#1F7A6C] tabular-nums mt-0.5">
                {trend.thisWeekAvgPct}%
              </div>
              <div className="text-xs text-[var(--mhc-ink-muted)]">
                {trend.thisWeekLoggedDays}/7 {language === "hi" ? "दिन" : language === "kn" ? "ದಿನ" : "days"}
              </div>
            </div>

            <div className="px-4 py-3 rounded-2xl bg-[#F7F3EE] border border-[#E6DFD5] text-center">
              <div className="text-xs font-semibold text-[var(--mhc-ink-secondary)]">
                {language === "hi" ? "पिछला सप्ताह" : language === "kn" ? "ಕಳೆದ ವಾರ" : "Last Week"}
              </div>
              <div className="text-2xl font-bold text-[var(--mhc-ink)] tabular-nums mt-0.5">
                {trend.lastWeekAvgPct}%
              </div>
              <div className="text-xs text-[var(--mhc-ink-muted)]">
                {trend.lastWeekLoggedDays}/7 {language === "hi" ? "दिन" : language === "kn" ? "ದಿನ" : "days"}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
