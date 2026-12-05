import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";
import type {
  AppLanguage,
  MoodCheckIn,
  NutritionLog,
  PregnantWoman,
} from "../types/maternal";
import { getLocalIsoDate } from "../utils/mealPlanner";
import {
  computeTodayDayScorePct,
  hasAnyLoggedData,
} from "../utils/nutritionReport";
import { getStageTargets } from "../utils/stageNutrition";

export interface CalendarDateExtra {
  emoji?: string;
  label?: string;
}

interface MonthCalendarCardProps {
  woman: PregnantWoman;
  selectedDate: string; // YYYY-MM-DD
  onSelectDate: (isoDate: string) => void;
  nutritionLogs: NutritionLog[];
  moodLogs?: MoodCheckIn[];
  language: AppLanguage;
  disableFuture?: boolean;
  title?: string;
  getDateExtra?: (isoDate: string) => CalendarDateExtra | undefined;
}

const WEEKDAY_HEADERS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function formatReadableDate(
  isoDate: string,
  language: AppLanguage = "en"
): string {
  const todayIso = getLocalIsoDate(new Date());
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;

  const formatted = parsed.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  if (isoDate === todayIso) {
    const todayWord =
      language === "hi" ? "आज" : language === "kn" ? "ಇಂದು" : "Today";
    return `${todayWord} · ${formatted}`;
  }
  return formatted;
}

export function formatShortCalendarDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export function MonthCalendarCard({
  woman,
  selectedDate,
  onSelectDate,
  nutritionLogs,
  moodLogs = [],
  language,
  disableFuture = false,
  title,
  getDateExtra,
}: MonthCalendarCardProps) {
  const todayIso = getLocalIsoDate(new Date());
  const initialDate = new Date(`${selectedDate}T00:00:00`);
  const [viewMonth, setViewMonth] = useState<{ year: number; month: number }>(
    () => ({
      year: Number.isNaN(initialDate.getTime())
        ? new Date().getFullYear()
        : initialDate.getFullYear(),
      month: Number.isNaN(initialDate.getTime())
        ? new Date().getMonth()
        : initialDate.getMonth(),
    })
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
    for (const m of moodLogs) {
      map.set(m.date, m);
    }
    return map;
  }, [moodLogs]);

  const monthTitle = useMemo(() => {
    const d = new Date(viewMonth.year, viewMonth.month, 1);
    return d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  }, [viewMonth]);

  const calendarCells = useMemo(() => {
    const firstOfMonth = new Date(viewMonth.year, viewMonth.month, 1);
    const daysInMonth = new Date(
      viewMonth.year,
      viewMonth.month + 1,
      0
    ).getDate();
    // Convert Sunday=0..Saturday=6 into Monday=0..Sunday=6
    const startOffset = (firstOfMonth.getDay() + 6) % 7;

    const cells: Array<{ iso: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < startOffset; i += 1) {
      cells.push({ iso: null, dayNum: null });
    }
    for (let dayNum = 1; dayNum <= daysInMonth; dayNum += 1) {
      const d = new Date(viewMonth.year, viewMonth.month, dayNum);
      cells.push({ iso: getLocalIsoDate(d), dayNum });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ iso: null, dayNum: null });
    }
    return cells;
  }, [viewMonth]);

  const shiftMonth = (delta: number) => {
    setViewMonth((prev) => {
      const next = new Date(prev.year, prev.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  };

  const jumpToToday = () => {
    const now = new Date();
    setViewMonth({ year: now.getFullYear(), month: now.getMonth() });
    onSelectDate(getLocalIsoDate(now));
  };

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-[#F7F3EE] border border-[#E6DFD5] space-y-4">
      {/* Month Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <CalendarDays className="w-5 h-5 text-[#1F7A6C] shrink-0" />
          <h3 className="text-base sm:text-lg font-bold text-[var(--mhc-ink)]">
            {title ? `${title} · ${monthTitle}` : monthTitle}
          </h3>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="Previous month"
            className="min-h-[44px] min-w-[44px] rounded-xl bg-white border border-[#DDD5C8] flex items-center justify-center text-[var(--mhc-ink)] hover:border-[#1F7A6C] cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={jumpToToday}
            className="min-h-[44px] px-3 py-2 rounded-xl bg-white border border-[#DDD5C8] text-xs font-bold text-[#1F7A6C] hover:border-[#1F7A6C] whitespace-nowrap cursor-pointer"
          >
            {language === "hi" ? "आज" : language === "kn" ? "ಇಂದು" : "Today"}
          </button>

          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label="Next month"
            className="min-h-[44px] min-w-[44px] rounded-xl bg-white border border-[#DDD5C8] flex items-center justify-center text-[var(--mhc-ink)] hover:border-[#1F7A6C] cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Weekday Column Headers */}
      <div className="grid grid-cols-7 gap-1.5 text-center">
        {WEEKDAY_HEADERS.map((wd) => (
          <div
            key={wd}
            className="text-xs font-bold text-[var(--mhc-ink-secondary)] py-1"
          >
            {wd}
          </div>
        ))}
      </div>

      {/* Date Grid */}
      <div className="grid grid-cols-7 gap-1.5">
        {calendarCells.map((cell, idx) => {
          if (!cell.iso || cell.dayNum === null) {
            return <div key={`empty_${idx}`} className="min-h-[60px]" />;
          }

          const iso = cell.iso;
          const isToday = iso === todayIso;
          const isSelected = iso === selectedDate;
          const isFuture = iso > todayIso;
          const disabled = disableFuture && isFuture;

          const nutLog = nutritionByDate.get(iso);
          const hasNut = hasAnyLoggedData(nutLog);
          const scorePct =
            hasNut && nutLog ? computeTodayDayScorePct(nutLog, targets) : null;
          const mood = moodByDate.get(iso);
          const extra = getDateExtra?.(iso);

          const scoreDotColor =
            scorePct === null
              ? ""
              : scorePct >= 70
                ? "bg-[#15803D]"
                : scorePct >= 45
                  ? "bg-[#D97706]"
                  : "bg-[#F59E0B]";

          return (
            <button
              key={iso}
              type="button"
              disabled={disabled}
              onClick={() => onSelectDate(iso)}
              aria-label={`${iso}${scorePct !== null ? `, score ${scorePct}%` : ""}${mood ? `, mood ${mood.moodEmoji}` : ""}`}
              aria-pressed={isSelected}
              className={`min-h-[64px] p-1.5 rounded-xl border text-left flex flex-col justify-between transition-colors ${
                isSelected
                  ? "bg-[#1F7A6C] text-white border-[#1F7A6C] shadow-xs cursor-pointer"
                  : isToday
                    ? "bg-[#F0FDFA] text-[var(--mhc-ink)] border-[#1F7A6C] hover:bg-[#D9F3EE]/50 cursor-pointer"
                    : disabled
                      ? "bg-white/40 text-[var(--mhc-ink-muted)] border-[#EAE5DC] opacity-55 cursor-not-allowed"
                      : "bg-white text-[var(--mhc-ink)] border-[#E2DAD0] hover:border-[#1F7A6C] cursor-pointer"
              }`}
            >
              <div className="flex items-center justify-between gap-1 w-full">
                <span
                  className={`text-xs font-bold tabular-nums ${
                    isSelected
                      ? "text-white"
                      : isToday
                        ? "text-[#1F7A6C]"
                        : "text-[var(--mhc-ink)]"
                  }`}
                >
                  {cell.dayNum}
                </span>
                {mood ? (
                  <span className="text-xs leading-none" aria-hidden="true">
                    {mood.moodEmoji}
                  </span>
                ) : extra?.emoji ? (
                  <span className="text-xs leading-none" aria-hidden="true">
                    {extra.emoji}
                  </span>
                ) : null}
              </div>

              <div className="w-full">
                {scorePct !== null ? (
                  <div className="flex items-center gap-1">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        isSelected ? "bg-[#D9F3EE]" : scoreDotColor
                      }`}
                    />
                    <span
                      className={`text-[10px] font-bold tabular-nums truncate ${
                        isSelected
                          ? "text-white"
                          : scorePct >= 70
                            ? "text-[#15803D]"
                            : "text-[#B45309]"
                      }`}
                    >
                      {scorePct}%
                    </span>
                  </div>
                ) : extra?.label ? (
                  <div
                    className={`text-[10px] font-medium truncate ${
                      isSelected ? "text-[#D9F3EE]" : "text-[var(--mhc-ink-muted)]"
                    }`}
                  >
                    {extra.label}
                  </div>
                ) : (
                  <div
                    className={`text-[10px] ${
                      isSelected ? "text-white/70" : "text-transparent"
                    }`}
                  >
                    ·
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Compact Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-[var(--mhc-ink-secondary)]">
        <span>
          {language === "hi"
            ? "किसी भी तारीख पर टैप करके उस दिन का डेटा देखें या बदलें"
            : language === "kn"
              ? "ಆ ದಿನದ ಡೇಟಾ ನೋಡಲು ಅಥವಾ ಬದಲಾಯಿಸಲು ದಿನಾಂಕ ಒತ್ತಿ"
              : "Tap any date to view or update entries saved for that specific day"}
        </span>
        <div className="flex items-center gap-3 font-semibold">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#15803D]" />
            <span>70%+</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#D97706]" />
            <span>45–69%</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]" />
            <span>&lt;45%</span>
          </span>
        </div>
      </div>
    </div>
  );
}

interface DatePickerBannerProps extends MonthCalendarCardProps {
  labelPrefix?: string;
}

export function DatePickerBanner({
  woman,
  selectedDate,
  onSelectDate,
  nutritionLogs,
  moodLogs = [],
  language,
  disableFuture = false,
  title,
  getDateExtra,
  labelPrefix,
}: DatePickerBannerProps) {
  const [open, setOpen] = useState(false);
  const todayIso = getLocalIsoDate(new Date());

  const shiftDay = (delta: number) => {
    const d = new Date(`${selectedDate}T00:00:00`);
    if (Number.isNaN(d.getTime())) return;
    d.setDate(d.getDate() + delta);
    const nextIso = getLocalIsoDate(d);
    if (disableFuture && nextIso > todayIso) return;
    onSelectDate(nextIso);
  };

  const canGoNext = !disableFuture || selectedDate < todayIso;

  return (
    <div className="space-y-3">
      <div className="p-3 rounded-2xl bg-[#F7F3EE] border border-[#E6DFD5] flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => shiftDay(-1)}
            aria-label="Previous day"
            className="min-h-[44px] min-w-[44px] rounded-xl bg-white border border-[#DDD5C8] flex items-center justify-center text-[var(--mhc-ink)] hover:border-[#1F7A6C] cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            aria-expanded={open}
            className={`min-h-[44px] px-4 py-2 rounded-xl border text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer ${
              open
                ? "bg-[#1F7A6C] text-white border-[#1F7A6C]"
                : "bg-white text-[var(--mhc-ink)] border-[#DDD5C8] hover:border-[#1F7A6C]"
            }`}
          >
            <CalendarDays
              className={`w-4 h-4 shrink-0 ${open ? "text-white" : "text-[#1F7A6C]"}`}
            />
            <span>
              {labelPrefix ? `${labelPrefix}: ` : ""}
              {formatReadableDate(selectedDate, language)}
            </span>
          </button>

          <button
            type="button"
            onClick={() => shiftDay(1)}
            disabled={!canGoNext}
            aria-label="Next day"
            className={`min-h-[44px] min-w-[44px] rounded-xl border flex items-center justify-center ${
              canGoNext
                ? "bg-white border-[#DDD5C8] text-[var(--mhc-ink)] hover:border-[#1F7A6C] cursor-pointer"
                : "bg-white/50 border-[#E6DFD5] text-[var(--mhc-ink-muted)] opacity-50 cursor-not-allowed"
            }`}
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          {selectedDate !== todayIso && (
            <button
              type="button"
              onClick={() => onSelectDate(todayIso)}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#1F7A6C] text-xs font-bold text-[#1F7A6C] hover:bg-[#F0FDFA] whitespace-nowrap cursor-pointer"
            >
              {language === "hi"
                ? "आज पर लौटें"
                : language === "kn"
                  ? "ಇಂದಿಗೆ ಹಿಂತಿರುಗಿ"
                  : "Back to Today"}
            </button>
          )}

          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#DDD5C8] text-xs font-bold text-[#1F7A6C] hover:border-[#1F7A6C] whitespace-nowrap cursor-pointer"
          >
            {open
              ? language === "hi"
                ? "कैलेंडर बंद करें"
                : language === "kn"
                  ? "ಕ್ಯಾಲೆಂಡರ್ ಮುಚ್ಚಿ"
                  : "Hide Calendar"
              : language === "hi"
                ? "कैलेंडर खोलें"
                : language === "kn"
                  ? "ಕ್ಯಾಲೆಂಡರ್ ತೆರೆಯಿರಿ"
                  : "Open Calendar"}
          </button>
        </div>
      </div>

      {open && (
        <MonthCalendarCard
          woman={woman}
          selectedDate={selectedDate}
          onSelectDate={(iso) => {
            onSelectDate(iso);
            setOpen(false);
          }}
          nutritionLogs={nutritionLogs}
          moodLogs={moodLogs}
          language={language}
          disableFuture={disableFuture}
          title={title}
          getDateExtra={getDateExtra}
        />
      )}
    </div>
  );
}

