import { ArrowRight, CheckCircle2, ChevronDown, ChevronUp, Info } from "lucide-react";
import { useMemo, useState } from "react";
import type {
  AppLanguage,
  MoodCheckIn,
  NutritionLog,
  PortalTab,
  PregnantWoman,
} from "../types/maternal";
import { getLocalIsoDate } from "../utils/mealPlanner";
import { buildTrendSeries } from "../utils/nutritionReport";
import {
  buildNutrientComparisons,
  generateStageGapTip,
  getStageTargets,
  type NutrientKey,
} from "../utils/stageNutrition";
import {
  DatePickerBanner,
  MonthCalendarCard,
  formatReadableDate,
  formatShortCalendarDate,
} from "./MonthCalendarCard";
import { SpeakButton } from "./SpeakButton";

interface StageNutritionScreenProps {
  woman: PregnantWoman;
  todayLog: NutritionLog;
  selectedDate: string;
  onSelectDate: (isoDate: string) => void;
  moodLogs: MoodCheckIn[];
  nutritionLogs: NutritionLog[];
  language: AppLanguage;
  onNavigate: (tab: PortalTab) => void;
}

export function StageNutritionScreen({
  woman,
  todayLog,
  selectedDate,
  onSelectDate,
  moodLogs,
  nutritionLogs,
  language,
  onNavigate,
}: StageNutritionScreenProps) {
  const [expandedKeys, setExpandedKeys] = useState<Record<NutrientKey, boolean>>({
    calories: false,
    protein: false,
    iron: true,
    calcium: false,
    folicAcid: false,
    water: false,
  });
  const [trendMode, setTrendMode] = useState<"7d" | "calendar">("7d");

  const targets = getStageTargets(woman.pregnancyWeek, woman.stage);
  const comparisons = buildNutrientComparisons(todayLog, targets);
  const gapTip = generateStageGapTip(comparisons, todayLog, language);
  const todayDate = new Date();
  const todayIso = getLocalIsoDate(todayDate);
  const isViewingToday = selectedDate === todayIso;
  const selectedDateLabel = formatReadableDate(selectedDate, language);

  const stageEmoji =
    targets.stage === "trimester_1"
      ? "🌱"
      : targets.stage === "trimester_2"
        ? "🌿"
        : targets.stage === "trimester_3"
          ? "🌸"
          : "🤱";

  const weekTitle =
    language === "hi"
      ? `सप्ताह ${woman.pregnancyWeek} — ${targets.stageLabel[language]}`
      : language === "kn"
        ? `ವಾರ ${woman.pregnancyWeek} — ${targets.stageLabel[language]}`
        : `Week ${woman.pregnancyWeek} — ${targets.stageLabel[language]}`;

  const screenTitle =
    language === "hi"
      ? "मेरे चरण के लिए पोषण ज़रूरतें"
      : language === "kn"
        ? "ನನ್ನ ಹಂತದ ಪೋಷಣೆಯ ಅಗತ್ಯಗಳು"
        : "Nutrition Needs for My Stage";

  const recent7Days = useMemo(
    () =>
      buildTrendSeries(
        nutritionLogs,
        7,
        todayDate,
        woman.pregnancyWeek,
        woman.stage,
        language
      ),
    [nutritionLogs, woman.pregnancyWeek, woman.stage, language]
  );

  const toggleWhyMatters = (key: NutrientKey) => {
    setExpandedKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const listenSummary = `${weekTitle}. ${selectedDateLabel}. ${targets.extraCaloriesNote[language]}. ${gapTip}`;

  return (
    <div className="space-y-6 pb-8">
      {/* Mode Switcher between Log, Summary, Stage Needs & Meal Plan */}
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-[#EFECE5] border border-[var(--mhc-border)] w-full sm:w-fit">
        <button
          type="button"
          onClick={() => onNavigate("nutrition")}
          className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold text-[var(--mhc-ink-secondary)] hover:text-[var(--mhc-ink)] whitespace-nowrap cursor-pointer"
        >
          {language === "hi"
            ? "आज का खाना लिखें"
            : language === "kn"
              ? "ಇಂದಿನ ಆಹಾರ ಸೇರಿಸಿ"
              : "Log Today's Food"}
        </button>
        <button
          type="button"
          onClick={() => onNavigate("food_summary")}
          className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold text-[var(--mhc-ink-secondary)] hover:text-[var(--mhc-ink)] whitespace-nowrap cursor-pointer"
        >
          {language === "hi"
            ? "आज का सारांश"
            : language === "kn"
              ? "ಇಂದಿನ ಸಾರಾಂಶ"
              : "Today's Summary"}
        </button>
        <button
          type="button"
          onClick={() => onNavigate("stage_nutrition")}
          className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 rounded-xl bg-white text-[#1F7A6C] shadow-sm text-sm font-bold whitespace-nowrap cursor-pointer"
        >
          {language === "hi"
            ? "मेरे चरण की ज़रूरतें"
            : language === "kn"
              ? "ನನ್ನ ಹಂತದ ಅಗತ್ಯಗಳು"
              : "Needs for My Stage"}
        </button>
        <button
          type="button"
          onClick={() => onNavigate("meal_planning")}
          className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold text-[var(--mhc-ink-secondary)] hover:text-[var(--mhc-ink)] whitespace-nowrap cursor-pointer"
        >
          {language === "hi"
            ? "भोजन और डाइट प्लान"
            : language === "kn"
              ? "ಆಹಾರ ಮತ್ತು ಡಯಟ್"
              : "Meal & Diet Plan"}
        </button>
      </div>

      {/* 1. Header Card + Calendar Date Picker */}
      <section className="mhc-card p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#1F7A6C]">
              <span className="text-xl" aria-hidden="true">
                {stageEmoji}
              </span>
              <span>
                {weekTitle} · {todayLog.date}
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-bold text-[var(--mhc-ink)]">
              {screenTitle}
            </h1>
            <p className="text-sm sm:text-base text-[var(--mhc-ink-secondary)]">
              {targets.extraCaloriesNote[language]}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <SpeakButton text={listenSummary} language={language} />
            <button
              type="button"
              onClick={() => onNavigate("nutrition")}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1F7A6C] hover:bg-[#176357] text-white text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <span>
                {language === "hi"
                  ? "खाना अपडेट करें"
                  : language === "kn"
                    ? "ಆಹಾರ ಬದಲಾಯಿಸಿ"
                    : "Update Food Log"}
              </span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          </div>
        </div>

        <DatePickerBanner
          woman={woman}
          selectedDate={selectedDate}
          onSelectDate={onSelectDate}
          nutritionLogs={nutritionLogs}
          moodLogs={moodLogs}
          language={language}
          disableFuture
          labelPrefix={language === "hi" ? "चुनी हुई तारीख" : language === "kn" ? "ಆಯ್ಕೆ ಮಾಡಿದ ದಿನಾಂಕ" : "Comparing Date"}
          title={language === "hi" ? "पोषण कैलेंडर" : language === "kn" ? "ಪೋಷಣೆ ಕ್ಯಾಲೆಂಡರ್" : "Stage Nutrition Calendar"}
        />
      </section>

      {/* 2. Plain-Language Auto-Generated Tip Banner */}
      <section className="p-5 rounded-2xl bg-[#FEF3C7] border border-[#FDE68A] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="text-3xl leading-none shrink-0" aria-hidden="true">
            🌻
          </span>
          <div>
            <div className="text-xs font-semibold text-[#92400E]">
              {isViewingToday
                ? language === "hi"
                  ? "आज की प्यार भरी सलाह"
                  : language === "kn"
                    ? "ಇಂದಿನ ಸರಳ ಸಲಹೆ"
                    : "Today's Gentle Tip"
                : language === "hi"
                  ? `${formatShortCalendarDate(selectedDate)} की सलाह`
                  : language === "kn"
                    ? `${formatShortCalendarDate(selectedDate)} ಸಲಹೆ`
                    : `Gentle Tip · ${formatShortCalendarDate(selectedDate)}`}
            </div>
            <p className="text-base sm:text-lg font-semibold text-[var(--mhc-ink)] mt-0.5">
              {gapTip}
            </p>
          </div>
        </div>
        <SpeakButton text={gapTip} language={language} compact />
      </section>

      {/* 3. Selected Day's Nutrition vs Your Target */}
      <section className="mhc-card p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="text-xl font-bold text-[var(--mhc-ink)]">
            {isViewingToday
              ? language === "hi"
                ? "आज का पोषण बनाम आपका लक्ष्य"
                : language === "kn"
                  ? "ಇಂದಿನ ಪೋಷಣೆ ಮತ್ತು ನಿಮ್ಮ ಗುರಿ"
                  : "Today's Nutrition vs Your Target"
              : language === "hi"
                ? `${formatShortCalendarDate(selectedDate)} का पोषण बनाम लक्ष्य`
                : language === "kn"
                  ? `${formatShortCalendarDate(selectedDate)} ಪೋಷಣೆ ಮತ್ತು ಗುರಿ`
                  : `Nutrition vs Target · ${formatShortCalendarDate(selectedDate)}`}
          </h2>
          <span className="text-xs font-medium text-[var(--mhc-ink-secondary)]">
            {todayLog.date} ·{" "}
            {language === "hi"
              ? "आपके भोजन और गोली के आधार पर अनुमान"
              : language === "kn"
                ? "ಸೇವಿಸಿದ ಆಹಾರ ಮತ್ತು ಮಾತ್ರೆಗಳ ಆಧಾರದ ಮೇಲೆ"
                : "Estimated from saved food, water & tablet taps"}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {comparisons.map((item) => {
            const onTrack = item.status === "on_track";
            const expanded = expandedKeys[item.key];

            return (
              <div
                key={item.key}
                className="p-4 sm:p-5 rounded-2xl bg-[#F7F3EE] border border-[#E6DFD5] flex flex-col justify-between gap-3.5"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="text-3xl leading-none shrink-0" aria-hidden="true">
                        {item.emoji}
                      </span>
                      <div className="min-w-0">
                        <div className="font-bold text-base sm:text-lg text-[var(--mhc-ink)]">
                          {item.label[language]}
                        </div>
                        <div className="text-sm font-semibold text-[var(--mhc-ink-secondary)] tabular-nums">
                          {item.actual.toLocaleString()} / {item.target.toLocaleString()}{" "}
                          {item.unit}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div
                        className={`text-lg font-bold tabular-nums ${
                          onTrack ? "text-[#15803D]" : "text-[#B45309]"
                        }`}
                      >
                        {item.pct}%
                      </div>
                      <div
                        className={`text-xs font-semibold inline-flex items-center gap-1 ${
                          onTrack ? "text-[#15803D]" : "text-[#B45309]"
                        }`}
                      >
                        {onTrack && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                        <span>
                          {onTrack
                            ? language === "hi"
                              ? "सही राह पर"
                              : language === "kn"
                                ? "ಸರಿಯಾಗಿದೆ"
                                : "On track"
                            : language === "hi"
                              ? "थोड़ा कम"
                              : language === "kn"
                                ? "ಸ್ವಲ್ಪ ಕಡಿಮೆ"
                                : "A bit low"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div
                    className="w-full h-3.5 rounded-full bg-white border border-[#E0D9CE] overflow-hidden"
                    role="progressbar"
                    aria-valuenow={item.pct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={item.label.en}
                  >
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        onTrack ? "bg-[#1F7A6C]" : "bg-[#D97706]"
                      }`}
                      style={{ width: `${item.pct}%` }}
                    />
                  </div>
                </div>

                {/* Expandable "Why this matters" */}
                <div className="pt-1">
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => toggleWhyMatters(item.key)}
                    className="min-h-[44px] w-full px-3 py-2 rounded-xl bg-white/80 hover:bg-white border border-[#E2DAD0] flex items-center justify-between gap-2 text-sm font-semibold text-[#1F7A6C] cursor-pointer transition-colors"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Info className="w-4 h-4 shrink-0" />
                      <span>
                        {language === "hi"
                          ? "यह क्यों ज़रूरी है?"
                          : language === "kn"
                            ? "ಇದು ಏಕೆ ಮುಖ್ಯ?"
                            : "Why this matters"}
                      </span>
                    </span>
                    {expanded ? (
                      <ChevronUp className="w-4 h-4 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 shrink-0" />
                    )}
                  </button>

                  {expanded && (
                    <div className="mt-2.5 p-3.5 rounded-xl bg-white border border-[#E2DAD0] flex items-start justify-between gap-3">
                      <p className="text-sm leading-relaxed text-[var(--mhc-ink)]">
                        {item.whyMatters[language]}
                      </p>
                      <SpeakButton
                        text={item.whyMatters[language]}
                        language={language}
                        compact
                      />
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. Weekly 7-Day Calendar Trend & Full Month Calendar */}
      <section className="mhc-card p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-[var(--mhc-ink)]">
              {language === "hi"
                ? "पिछले 7 दिनों का पोषण"
                : language === "kn"
                  ? "ಕಳೆದ 7 ದಿನಗಳ ಪೋಷಣೆ"
                  : "Last 7 Days Nutrition Trend"}
            </h2>
            <p className="text-sm text-[var(--mhc-ink-secondary)] mt-0.5">
              {language === "hi"
                ? "किसी भी दिन पर टैप करके उस तारीख का डेटा देखें"
                : language === "kn"
                  ? "ಆ ದಿನಾಂಕದ ವಿವರ ನೋಡಲು ಯಾವುದೇ ದಿನವನ್ನು ಒತ್ತಿ"
                  : "Tap any day bar or calendar date to view targets for that exact date"}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F3F1EC] border border-[var(--mhc-border)]">
              <button
                type="button"
                onClick={() => setTrendMode("7d")}
                className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer ${
                  trendMode === "7d"
                    ? "bg-white text-[#1F7A6C] shadow-xs"
                    : "text-[var(--mhc-ink-secondary)] hover:text-[var(--mhc-ink)]"
                }`}
              >
                {language === "hi" ? "7 दिन" : language === "kn" ? "7 ದಿನ" : "7 Days"}
              </button>
              <button
                type="button"
                onClick={() => setTrendMode("calendar")}
                className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer ${
                  trendMode === "calendar"
                    ? "bg-white text-[#1F7A6C] shadow-xs"
                    : "text-[var(--mhc-ink-secondary)] hover:text-[var(--mhc-ink)]"
                }`}
              >
                {language === "hi" ? "कैलेंडर" : language === "kn" ? "ಕ್ಯಾಲೆಂಡರ್" : "Calendar"}
              </button>
            </div>

            <div className="flex items-center gap-4 text-xs font-semibold text-[var(--mhc-ink-secondary)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-[#15803D]" />
                <span>70%+</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-[#D97706]" />
                <span>45–69%</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-[#F59E0B]" />
                <span>&lt;45%</span>
              </span>
            </div>
          </div>
        </div>

        {trendMode === "calendar" ? (
          <MonthCalendarCard
            woman={woman}
            selectedDate={selectedDate}
            onSelectDate={onSelectDate}
            nutritionLogs={nutritionLogs}
            moodLogs={moodLogs}
            language={language}
            disableFuture
            title={language === "hi" ? "मासिक कैलेंडर" : language === "kn" ? "ತಿಂಗಳ ಕ್ಯಾಲೆಂಡರ್" : "Monthly Nutrition Calendar"}
          />
        ) : (
          <div className="p-4 sm:p-5 rounded-2xl bg-[#F7F3EE] border border-[#E6DFD5]">
            <div className="grid grid-cols-7 gap-2 sm:gap-4 items-end h-48 pt-4">
              {recent7Days.map((day) => {
                const isPicked = day.date === selectedDate;
                const shortCal = formatShortCalendarDate(day.date);

                if (!day.hasData || day.scorePct === null) {
                  return (
                    <button
                      key={day.date}
                      type="button"
                      onClick={() => onSelectDate(day.date)}
                      className="h-full flex flex-col items-center justify-end gap-1.5 cursor-pointer group"
                    >
                      <span className="text-[11px] font-semibold text-[var(--mhc-ink-muted)] whitespace-nowrap">
                        {language === "hi" ? "डेटा नहीं" : language === "kn" ? "ಡೇಟಾ ಇಲ್ಲ" : "No data"}
                      </span>
                      <div
                        className={`w-full max-w-[44px] flex-1 bg-white/70 rounded-xl border border-dashed p-1 flex items-center justify-center ${
                          isPicked
                            ? "border-[#1F7A6C] ring-2 ring-[#1F7A6C]/30"
                            : "border-[#D8D1C7] group-hover:border-[#1F7A6C]"
                        }`}
                      >
                        <span className="text-[10px] font-semibold text-[var(--mhc-ink-muted)]">
                          —
                        </span>
                      </div>
                      <span className="text-xs font-semibold text-[var(--mhc-ink)] whitespace-nowrap">
                        {day.shortLabel}
                      </span>
                      <span className="text-[10px] font-medium text-[var(--mhc-ink-muted)] whitespace-nowrap">
                        {shortCal}
                      </span>
                    </button>
                  );
                }

                const barColor =
                  day.scorePct >= 70
                    ? "bg-[#1F7A6C]"
                    : day.scorePct >= 45
                      ? "bg-[#D97706]"
                      : "bg-[#F59E0B]";
                const textTone =
                  day.scorePct >= 70 ? "text-[#15803D]" : "text-[#B45309]";

                return (
                  <button
                    key={day.date}
                    type="button"
                    onClick={() => onSelectDate(day.date)}
                    className="h-full flex flex-col items-center justify-end gap-1.5 cursor-pointer group"
                  >
                    <span className={`text-xs font-bold tabular-nums ${textTone}`}>
                      {day.scorePct}%
                    </span>
                    <div
                      className={`w-full max-w-[44px] flex-1 bg-white rounded-xl border p-1 flex items-end transition-all ${
                        isPicked
                          ? "border-[#1F7A6C] ring-2 ring-[#1F7A6C]/35"
                          : "border-[#E2DAD0] group-hover:border-[#1F7A6C]"
                      }`}
                    >
                      <div
                        className={`w-full rounded-lg transition-all duration-300 ${barColor}`}
                        style={{ height: `${Math.max(14, day.scorePct)}%` }}
                        title={`${day.date}: ${day.scorePct}%`}
                      />
                    </div>
                    <span
                      className={`text-xs font-semibold whitespace-nowrap ${
                        isPicked ? "text-[#1F7A6C]" : "text-[var(--mhc-ink)]"
                      }`}
                    >
                      {day.shortLabel}
                    </span>
                    <span className="text-[10px] font-medium text-[var(--mhc-ink-muted)] whitespace-nowrap">
                      {shortCal}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
