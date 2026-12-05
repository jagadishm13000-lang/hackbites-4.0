import {
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  LinearScale,
  type Plugin,
} from "chart.js";
import { jsPDF } from "jspdf";
import type {
  AppLanguage,
  AshaWorker,
  NutritionLog,
  PregnantWoman,
} from "../types/maternal";
import { getLocalIsoDate } from "./mealPlanner";
import {
  computeDailyNutritionScorePct,
  getStageTargets,
  type StageTargets,
} from "./stageNutrition";

Chart.register(BarController, BarElement, CategoryScale, LinearScale);

export type ReportRangeDays = 7 | 30;

export interface DailyTrendPoint {
  date: string;
  shortLabel: string;
  hasData: boolean;
  scorePct: number | null;
  log?: NutritionLog;
}

export interface PeriodNutritionBreakdown {
  daysCount: ReportRangeDays;
  startDate: string;
  endDate: string;
  loggedDaysCount: number;
  avgScorePct: number | null;
  averages: {
    fruits: number | null;
    greens: number | null;
    protein: number | null;
    grains: number | null;
    dairy: number | null;
    nuts: number | null;
    junkFood: number | null;
    waterGlasses: number | null;
  };
  ironDaysTaken: number;
  ironAdherencePct: number | null;
  calciumDaysTaken: number;
  calciumAdherencePct: number | null;
}

export function hasAnyLoggedData(log?: NutritionLog | null): boolean {
  if (!log) return false;
  return (
    log.fruits > 0 ||
    log.greens > 0 ||
    log.protein > 0 ||
    log.grains > 0 ||
    log.dairy > 0 ||
    log.nuts > 0 ||
    log.junkFood > 0 ||
    log.waterGlasses > 0 ||
    log.ironTaken ||
    log.calciumTaken
  );
}

export function computeTodayDayScorePct(
  log: NutritionLog,
  targets: StageTargets
): number {
  if (!hasAnyLoggedData(log)) return 0;
  return computeDailyNutritionScorePct(log, targets);
}

export function getScoreTier(scorePct: number): "strong" | "lighter" | "boost" {
  if (scorePct >= 70) return "strong";
  if (scorePct >= 45) return "lighter";
  return "boost";
}

export function buildTrendSeries(
  nutritionLogs: NutritionLog[],
  daysCount: ReportRangeDays,
  todayDate: Date,
  pregnancyWeek: number,
  stage: PregnantWoman["stage"],
  language: AppLanguage = "en"
): DailyTrendPoint[] {
  const targets = getStageTargets(pregnancyWeek, stage);
  const todayIso = getLocalIsoDate(todayDate);
  const byDate = new Map<string, NutritionLog>();
  for (const log of nutritionLogs) {
    byDate.set(log.date, log);
  }

  const points: DailyTrendPoint[] = [];
  for (let offset = daysCount - 1; offset >= 0; offset -= 1) {
    const d = new Date(
      todayDate.getFullYear(),
      todayDate.getMonth(),
      todayDate.getDate() - offset
    );
    const iso = getLocalIsoDate(d);
    const log = byDate.get(iso);
    const logged = hasAnyLoggedData(log);

    let shortLabel: string;
    if (iso === todayIso) {
      shortLabel =
        language === "hi" ? "आज" : language === "kn" ? "ಇಂದು" : "Today";
    } else if (daysCount === 7) {
      shortLabel = d.toLocaleDateString("en-US", { weekday: "short" });
    } else {
      shortLabel = `${d.getDate()}`;
    }

    points.push({
      date: iso,
      shortLabel,
      hasData: logged,
      scorePct: logged && log ? computeDailyNutritionScorePct(log, targets) : null,
      log: logged ? log : undefined,
    });
  }

  return points;
}

function roundOne(val: number): number {
  return Math.round(val * 10) / 10;
}

export function computePeriodBreakdown(
  series: DailyTrendPoint[],
  daysCount: ReportRangeDays
): PeriodNutritionBreakdown {
  const logged = series.filter(
    (p): p is DailyTrendPoint & { log: NutritionLog; scorePct: number } =>
      p.hasData && Boolean(p.log) && p.scorePct !== null
  );
  const count = logged.length;
  const startDate = series[0]?.date || getLocalIsoDate();
  const endDate = series[series.length - 1]?.date || startDate;

  if (count === 0) {
    return {
      daysCount,
      startDate,
      endDate,
      loggedDaysCount: 0,
      avgScorePct: null,
      averages: {
        fruits: null,
        greens: null,
        protein: null,
        grains: null,
        dairy: null,
        nuts: null,
        junkFood: null,
        waterGlasses: null,
      },
      ironDaysTaken: 0,
      ironAdherencePct: null,
      calciumDaysTaken: 0,
      calciumAdherencePct: null,
    };
  }

  const sum = logged.reduce(
    (acc, item) => {
      acc.score += item.scorePct;
      acc.fruits += item.log.fruits;
      acc.greens += item.log.greens;
      acc.protein += item.log.protein;
      acc.grains += item.log.grains;
      acc.dairy += item.log.dairy;
      acc.nuts += item.log.nuts;
      acc.junkFood += item.log.junkFood;
      acc.water += item.log.waterGlasses;
      if (item.log.ironTaken) acc.iron += 1;
      if (item.log.calciumTaken) acc.calcium += 1;
      return acc;
    },
    {
      score: 0,
      fruits: 0,
      greens: 0,
      protein: 0,
      grains: 0,
      dairy: 0,
      nuts: 0,
      junkFood: 0,
      water: 0,
      iron: 0,
      calcium: 0,
    }
  );

  return {
    daysCount,
    startDate,
    endDate,
    loggedDaysCount: count,
    avgScorePct: Math.round(sum.score / count),
    averages: {
      fruits: roundOne(sum.fruits / count),
      greens: roundOne(sum.greens / count),
      protein: roundOne(sum.protein / count),
      grains: roundOne(sum.grains / count),
      dairy: roundOne(sum.dairy / count),
      nuts: roundOne(sum.nuts / count),
      junkFood: roundOne(sum.junkFood / count),
      waterGlasses: roundOne(sum.water / count),
    },
    ironDaysTaken: sum.iron,
    ironAdherencePct: Math.round((sum.iron / count) * 100),
    calciumDaysTaken: sum.calcium,
    calciumAdherencePct: Math.round((sum.calcium / count) * 100),
  };
}

export function generateTodaySummaryLine(
  log: NutritionLog,
  targets: StageTargets,
  language: AppLanguage
): string {
  if (!hasAnyLoggedData(log)) {
    return {
      en: "Nothing logged for today yet — tap Log Today's Food whenever you eat or drink.",
      hi: "आज अभी तक कुछ दर्ज नहीं हुआ है — खाना या पानी लेने पर टैप करें।",
      kn: "ಇಂದು ಇನ್ನೂ ಏನನ್ನೂ ದಾಖಲಿಸಿಲ್ಲ — ನೀವು ತಿಂದಾಗ ಅಥವಾ ಕುಡಿದಾಗ ಟ್ಯಾಪ್ ಮಾಡಿ.",
    }[language];
  }

  // Pick a real strength from her logged values
  const strengths: Array<{ en: string; hi: string; kn: string }> = [];
  if (log.protein >= 2) {
    strengths.push({
      en: "Good protein today",
      hi: "आज प्रोटीन अच्छा रहा",
      kn: "ಇಂದು ಪ್ರೋಟೀನ್ ಚೆನ್ನಾಗಿದೆ",
    });
  }
  if (log.greens >= 2) {
    strengths.push({
      en: "Great leafy greens today",
      hi: "आज हरी सब्ज़ी बहुत अच्छी ली",
      kn: "ಇಂದು ಹಸಿರು ಸೊಪ್ಪು ಚೆನ್ನಾಗಿ ತಿಂದಿದ್ದೀರಿ",
    });
  }
  if (log.waterGlasses >= Math.max(6, targets.water - 2)) {
    strengths.push({
      en: "Great hydration today",
      hi: "आज पानी अच्छा पिया",
      kn: "ಇಂದು ನೀರು ಚೆನ್ನಾಗಿ ಕುಡಿದಿದ್ದೀರಿ",
    });
  }
  if (log.dairy >= 1 && log.fruits >= 1) {
    strengths.push({
      en: "Nice fruit and dairy mix today",
      hi: "आज फल और दूध अच्छा रहा",
      kn: "ಇಂದು ಹಣ್ಣು ಮತ್ತು ಹಾಲು ಚೆನ್ನಾಗಿದೆ",
    });
  }
  if (strengths.length === 0) {
    strengths.push({
      en: "Good start today",
      hi: "आज अच्छी शुरुआत की",
      kn: "ಇಂದು ಒಳ್ಳೆಯ ಆರಂಭ",
    });
  }

  // Pick a real gentle next step from missing/low categories
  let nextStep: Record<AppLanguage, string>;
  if (log.greens === 0) {
    nextStep = {
      en: "try adding one serving of greens tomorrow.",
      hi: "कल एक कटोरी हरी सब्ज़ी भी जोड़ें।",
      kn: "ನಾಳೆ ಒಂದು ಬಾರಿ ಹಸಿರು ಸೊಪ್ಪು ಸೇರಿಸಲು ಪ್ರಯತ್ನಿಸಿ.",
    };
  } else if (log.waterGlasses < 6) {
    nextStep = {
      en: `keep sipping water (${log.waterGlasses}/${targets.water} glasses so far).`,
      hi: `थोड़ा और पानी पिएं (${log.waterGlasses}/${targets.water} गिलास पूरे हुए)।`,
      kn: `ಇನ್ನಷ್ಟು ನೀರು ಕುಡಿಯಿರಿ (ಇದುವರೆಗೆ ${log.waterGlasses}/${targets.water} ಲೋಟ).`,
    };
  } else if (!log.ironTaken || !log.calciumTaken) {
    nextStep = {
      en: "remember your iron and calcium tablets after a meal.",
      hi: "खाने के बाद अपनी आयरन और कैल्शियम गोली लेना न भूलें।",
      kn: "ಊಟದ ನಂತರ ಕಬ್ಬಿಣ ಮತ್ತು ಕ್ಯಾಲ್ಸಿಯಂ ಮಾತ್ರೆಗಳನ್ನು ತೆಗೆದುಕೊಳ್ಳಲು ಮರೆಯಬೇಡಿ.",
    };
  } else if (log.protein < 2) {
    nextStep = {
      en: "try adding a bowl of dal, paneer, or an egg for extra protein.",
      hi: "थोड़ा और प्रोटीन के लिए एक कटोरी दाल, पनीर या अंडा जोड़ें।",
      kn: "ಹೆಚ್ಚು ಪ್ರೋಟೀನ್‌ಗಾಗಿ ಬೇಳೆ, ಪನೀರ್ ಅಥವಾ ಮೊಟ್ಟೆ ಸೇರಿಸಿ.",
    };
  } else if (log.dairy === 0) {
    nextStep = {
      en: "a cup of milk or curd would round out your calcium.",
      hi: "एक गिलास दूध या दही से कैल्शियम और अच्छा होगा।",
      kn: "ಒಂದು ಲೋಟ ಹಾಲು ಅಥವಾ ಮೊಸರು ಕ್ಯಾಲ್ಸಿಯಂಗೆ ಸಹಾಯ ಮಾಡುತ್ತದೆ.",
    };
  } else if (log.fruits === 0) {
    nextStep = {
      en: "try adding one fresh seasonal fruit tomorrow.",
      hi: "कल एक ताज़ा मौसमी फल भी शामिल करें।",
      kn: "ನಾಳೆ ಒಂದು ತಾಜಾ ಹಣ್ಣು ಸೇರಿಸಲು ಪ್ರಯತ್ನಿಸಿ.",
    };
  } else {
    nextStep = {
      en: "you nourished yourself and baby wonderfully across food groups!",
      hi: "आपने आज हर तरह के पौष्टिक भोजन से बहुत अच्छा संतुलन बनाया!",
      kn: "ಇಂದು ನೀವು ಎಲ್ಲಾ ಪೌಷ್ಟಿಕ ಆಹಾರಗಳನ್ನು ಚೆನ್ನಾಗಿ ಸಮತೋಲನಗೊಳಿಸಿದ್ದೀರಿ!",
    };
  }

  return `${strengths[0][language]} — ${nextStep[language]}`;
}

export function generateTrendTakeaway(
  series: DailyTrendPoint[],
  breakdown: PeriodNutritionBreakdown,
  language: AppLanguage = "en"
): string {
  const logged = series.filter(
    (p): p is DailyTrendPoint & { scorePct: number; log: NutritionLog } =>
      p.hasData && p.scorePct !== null && Boolean(p.log)
  );

  if (logged.length === 0) {
    return {
      en: "No nutrition entries were logged in this date range yet. Once you start tapping daily foods and water, your real trend and averages will appear here.",
      hi: "इस अवधि में अभी कोई भोजन दर्ज नहीं हुआ है। जैसे ही आप रोज़ का खाना और पानी जोड़ेंगी, यहाँ आपका सही रुझान दिखेगा।",
      kn: "ಈ ಅವಧಿಯಲ್ಲಿ ಇನ್ನೂ ಆಹಾರ ದಾಖಲಾಗಿಲ್ಲ. ನೀವು ಪ್ರತಿದಿನ ಆಹಾರ ಮತ್ತು ನೀರು ಸೇರಿಸಿದಾಗ ನಿಮ್ಮ ನಿಜವಾದ ಪ್ರಗತಿ ಇಲ್ಲಿ ಕಾಣಿಸುತ್ತದೆ.",
    }[language];
  }

  const avg = breakdown.avgScorePct ?? 0;
  let direction: "improving" | "steady" | "needs_attention" = "steady";

  if (logged.length >= 4) {
    const mid = Math.floor(logged.length / 2);
    const firstHalf =
      logged.slice(0, mid).reduce((s, d) => s + d.scorePct, 0) / mid;
    const secondHalf =
      logged.slice(mid).reduce((s, d) => s + d.scorePct, 0) /
      (logged.length - mid);
    if (secondHalf - firstHalf >= 6) direction = "improving";
    else if (firstHalf - secondHalf >= 8 || avg < 50) direction = "needs_attention";
  } else if (avg < 50) {
    direction = "needs_attention";
  }

  const waterAvg = breakdown.averages.waterGlasses ?? 0;
  const greensAvg = breakdown.averages.greens ?? 0;
  const tabletPct = Math.min(
    breakdown.ironAdherencePct ?? 100,
    breakdown.calciumAdherencePct ?? 100
  );

  let focusTip: Record<AppLanguage, string>;
  if (tabletPct < 70) {
    focusTip = {
      en: "Keeping your iron and calcium tablets near your plate can help boost daily consistency.",
      hi: "रोज़ की थाली के पास आयरन और कैल्शियम की गोली रखने से नियमितता बनी रहती है।",
      kn: "ಊಟದ ತಟ್ಟೆಯ ಹತ್ತಿರ ಕಬ್ಬಿಣ ಮತ್ತು ಕ್ಯಾಲ್ಸಿಯಂ ಮಾತ್ರೆಗಳನ್ನು ಇಟ್ಟುಕೊಳ್ಳುವುದರಿಂದ ನೆನಪಿರುತ್ತದೆ.",
    };
  } else if (waterAvg < 6) {
    focusTip = {
      en: `Water averaged ${waterAvg} glasses/day — keeping a filled glass close by makes reaching 8 easier.`,
      hi: `पानी का औसत ${waterAvg} गिलास/दिन रहा — पास में बोतल रखने से 8 गिलास पूरे करना आसान होगा।`,
      kn: `ದಿನಕ್ಕೆ ಸರಾಸರಿ ${waterAvg} ಲೋಟ ನೀರು ಆಗಿದೆ — ಹತ್ತಿರದಲ್ಲಿ ಬಾಟಲಿ ಇಟ್ಟುಕೊಂಡರೆ 8 ಲೋಟ ಸುಲಭ.`,
    };
  } else if (greensAvg < 1.5) {
    focusTip = {
      en: "Adding one extra serving of greens or dal each day will lift your iron and folate even higher.",
      hi: "रोज़ एक कटोरी हरी सब्ज़ी या दाल जोड़ने से आयरन और फोलेट और बेहतर होगा।",
      kn: "ಪ್ರತಿದಿನ ಒಂದು ಸಲ ಹೆಚ್ಚು ಸೊಪ್ಪು ಅಥವಾ ಬೇಳೆ ಸೇರಿಸಿದರೆ ಕಬ್ಬಿಣಾಂಶ ಇನ್ನಷ್ಟು ಹೆಚ್ಚಾಗುತ್ತದೆ.",
    };
  } else {
    focusTip = {
      en: "Your variety across greens, protein, hydration, and daily tablets is supporting baby gently every day.",
      hi: "हरी सब्ज़ी, प्रोटीन, पानी और रोज़ की गोली का यह संतुलन शिशु के विकास में बहुत मदद कर रहा है।",
      kn: "ಸೊಪ್ಪು, ಪ್ರೋಟೀನ್, ನೀರು ಮತ್ತು ಮಾತ್ರೆಗಳ ಈ ಸಮತೋಲನ ಮಗುವಿನ ಬೆಳವಣಿಗೆಗೆ ತುಂಬಾ ಸಹಕಾರಿ.",
    };
  }

  if (direction === "improving") {
    return `${
      {
        en: `Your nutrition trend is improving (averaging ${avg}% across ${logged.length} logged days).`,
        hi: `आपका पोषण स्तर लगातार सुधर रहा है (${logged.length} दिनों में औसत ${avg}%)।`,
        kn: `ನಿಮ್ಮ ಪೋಷಣೆಯ ಪ್ರಗತಿ ಸುಧಾರಿಸುತ್ತಿದೆ (${logged.length} ದಿನಗಳಲ್ಲಿ ಸರಾಸರಿ ${avg}%).`,
      }[language]
    } ${focusTip[language]}`;
  }

  if (direction === "needs_attention") {
    return `${
      {
        en: `Your recent days averaged ${avg}% across ${logged.length} logged days — gentle daily additions make a big difference.`,
        hi: `पिछले ${logged.length} दिनों में औसत ${avg}% रहा — रोज़ थोड़ा-सा पौष्टिक जोड़ने से अच्छा सुधार होगा।`,
        kn: `ಕಳೆದ ${logged.length} ದಿನಗಳಲ್ಲಿ ಸರಾಸರಿ ${avg}% ಇದೆ — ಪ್ರತಿದಿನ ಸ್ವಲ್ಪ ಹೆಚ್ಚು ಪೌಷ್ಟಿಕ ಆಹಾರ ಸೇರಿಸಿದರೆ ಉತ್ತಮವಾಗುತ್ತದೆ.`,
      }[language]
    } ${focusTip[language]}`;
  }

  return `${
    {
      en: `Your nutrition trend is steady at an average of ${avg}% across ${logged.length} logged days.`,
      hi: `आपका पोषण ${logged.length} दिनों में ${avg}% औसत के साथ स्थिर बना हुआ है।`,
      kn: `ನಿಮ್ಮ ಪೋಷಣೆ ${logged.length} ದಿನಗಳಲ್ಲಿ ಸರಾಸರಿ ${avg}% ನೊಂದಿಗೆ ಸ್ಥಿರವಾಗಿದೆ.`,
    }[language]
  } ${focusTip[language]}`;
}

export async function renderTrendChartDataUrl(
  series: DailyTrendPoint[],
  daysCount: ReportRangeDays
): Promise<string> {
  const canvas = document.createElement("canvas");
  const width = 960;
  const height = 340;
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not initialize chart canvas");
  }

  const labels = series.map((p) =>
    daysCount === 7 ? p.shortLabel : p.date.slice(5)
  );
  const values = series.map((p) => (p.hasData && p.scorePct !== null ? p.scorePct : 0));
  const colors = series.map((p) => {
    if (!p.hasData || p.scorePct === null) return "#E5E1D8";
    if (p.scorePct >= 70) return "#1F7A6C";
    if (p.scorePct >= 45) return "#D97706";
    return "#F59E0B";
  });

  const valueLabelPlugin: Plugin<"bar"> = {
    id: "valueLabels",
    afterDatasetsDraw(chart) {
      const { ctx: c, data } = chart;
      const meta = chart.getDatasetMeta(0);
      c.save();
      c.textAlign = "center";
      c.textBaseline = "bottom";

      meta.data.forEach((bar, index) => {
        const point = series[index];
        if (!point) return;

        if (!point.hasData || point.scorePct === null) {
          if (daysCount === 7 || index % 3 === 0) {
            c.font = "600 10px sans-serif";
            c.fillStyle = "#6E7D78";
            c.fillText("No data", bar.x, chart.chartArea.bottom - 6);
          }
          return;
        }

        if (daysCount === 30 && data.labels && data.labels.length > 15 && index % 2 !== 0 && index !== data.labels.length - 1) {
          return;
        }

        c.font = daysCount === 7 ? "700 13px sans-serif" : "700 10px sans-serif";
        c.fillStyle = point.scorePct >= 70 ? "#15803D" : "#B45309";
        c.fillText(`${point.scorePct}%`, bar.x, bar.y - 6);
      });

      c.restore();
    },
  };

  const chartBgPlugin: Plugin<"bar"> = {
    id: "creamBg",
    beforeDraw(chart) {
      const { ctx: c } = chart;
      c.save();
      c.fillStyle = "#F7F3EE";
      c.fillRect(0, 0, chart.width, chart.height);
      c.restore();
    },
  };

  const chart = new Chart(ctx, {
    type: "bar",
    data: {
      labels,
      datasets: [
        {
          data: values,
          backgroundColor: colors,
          borderRadius: daysCount === 7 ? 12 : 6,
          borderSkipped: false,
          maxBarThickness: daysCount === 7 ? 42 : 16,
        },
      ],
    },
    options: {
      responsive: false,
      animation: false,
      layout: {
        padding: { top: 28, right: 18, left: 12, bottom: 10 },
      },
      plugins: {
        legend: { display: false },
        tooltip: { enabled: false },
      },
      scales: {
        x: {
          grid: { display: false },
          border: { display: false },
          ticks: {
            color: "#1C2623",
            font: { size: daysCount === 7 ? 12 : 10, weight: 600 },
            maxRotation: 0,
            autoSkip: daysCount === 30,
            maxTicksLimit: daysCount === 7 ? 7 : 10,
          },
        },
        y: {
          min: 0,
          max: 110,
          border: { display: false },
          grid: {
            color: "#E6DFD5",
          },
          ticks: {
            stepSize: 25,
            color: "#6E7D78",
            font: { size: 11 },
            callback: (v) => (Number(v) <= 100 ? `${v}%` : ""),
          },
        },
      },
    },
    plugins: [chartBgPlugin, valueLabelPlugin],
  });

  const dataUrl = canvas.toDataURL("image/png");
  chart.destroy();
  return dataUrl;
}

export async function generateNutritionPdfReport(params: {
  woman: PregnantWoman;
  nutritionLogs: NutritionLog[];
  todayDate?: Date;
  daysCount: ReportRangeDays;
}): Promise<string> {
  const { woman, nutritionLogs, daysCount } = params;
  const todayDate = params.todayDate || new Date();
  const targets = getStageTargets(woman.pregnancyWeek, woman.stage);
  const series = buildTrendSeries(
    nutritionLogs,
    daysCount,
    todayDate,
    woman.pregnancyWeek,
    woman.stage,
    "en"
  );
  const breakdown = computePeriodBreakdown(series, daysCount);
  const takeaway = generateTrendTakeaway(series, breakdown, "en");
  const chartImg = await renderTrendChartDataUrl(series, daysCount);

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 210mm
  const margin = 15;
  const contentWidth = pageWidth - margin * 2; // 180mm

  // Soft canvas background
  doc.setFillColor(250, 249, 246); // #FAF9F6
  doc.rect(0, 0, pageWidth, 297, "F");

  // 1. Header Banner (Teal)
  doc.setFillColor(31, 122, 108); // #1F7A6C
  doc.roundedRect(margin, 14, contentWidth, 28, 4, 4, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("Maternal Health Connect - Nutrition Report", margin + 6, 24);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  const stageText = `Week ${woman.pregnancyWeek} (${targets.stageLabel.en})`;
  doc.text(
    `Patient: ${woman.name}   |   ${stageText}   |   Range: ${breakdown.startDate} to ${breakdown.endDate} (Last ${daysCount} Days)`,
    margin + 6,
    33
  );

  // Patient Quick Summary Strip (Soft Cream)
  doc.setFillColor(247, 243, 238); // #F7F3EE
  doc.setDrawColor(230, 223, 213);
  doc.roundedRect(margin, 46, contentWidth, 16, 3, 3, "FD");

  doc.setTextColor(28, 38, 35); // #1C2623
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  const loggedSummary = `Days Logged: ${breakdown.loggedDaysCount} of ${daysCount} days`;
  const avgSummary =
    breakdown.avgScorePct !== null
      ? `Average Day Score: ${breakdown.avgScorePct}%`
      : "Average Day Score: No data";
  const villageSummary = `Village: ${woman.village}`;
  doc.text(loggedSummary, margin + 6, 55.5);
  doc.text(avgSummary, margin + 68, 55.5);
  doc.text(villageSummary, margin + 132, 55.5);

  // 2. Real Chart Section
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(28, 38, 35);
  doc.text(`Last ${daysCount} Days Nutrition Trend`, margin, 71);

  // Legend dots drawn cleanly as vector circles
  const legendY = 70;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setFillColor(31, 122, 108);
  doc.circle(margin + 96, legendY - 1, 1.5, "F");
  doc.text("70%+ Strong", margin + 99, legendY);

  doc.setFillColor(217, 119, 6);
  doc.circle(margin + 123, legendY - 1, 1.5, "F");
  doc.text("45-69% Lighter", margin + 126, legendY);

  doc.setFillColor(245, 158, 11);
  doc.circle(margin + 153, legendY - 1, 1.5, "F");
  doc.text("<45% Boost", margin + 156, legendY);

  doc.setDrawColor(229, 225, 216);
  doc.setFillColor(247, 243, 238);
  doc.roundedRect(margin, 74, contentWidth, 64, 3, 3, "FD");
  doc.addImage(chartImg, "PNG", margin + 2, 76, contentWidth - 4, 60);

  // 3. Nutrient Breakdown Table
  let y = 147;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(28, 38, 35);
  doc.text(
    `Average Daily Intake Breakdown (${breakdown.loggedDaysCount} logged days)`,
    margin,
    y
  );
  y += 4;

  // Table header
  doc.setFillColor(31, 122, 108);
  doc.roundedRect(margin, y, contentWidth, 9, 2, 2, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.text("Category", margin + 4, y + 6);
  doc.text("Actual Daily Average / Adherence", margin + 108, y + 6);
  y += 9;

  const fmtAvg = (val: number | null, unit: string) =>
    val === null ? "No data" : `${val} ${unit}`;

  const rows: Array<{ label: string; value: string }> = [
    { label: "Fruits", value: fmtAvg(breakdown.averages.fruits, "servings / day") },
    {
      label: "Greens / Vegetables",
      value: fmtAvg(breakdown.averages.greens, "servings / day"),
    },
    {
      label: "Dal / Eggs / Protein",
      value: fmtAvg(breakdown.averages.protein, "servings / day"),
    },
    {
      label: "Roti / Rice (Grains)",
      value: fmtAvg(breakdown.averages.grains, "servings / day"),
    },
    {
      label: "Milk / Dairy",
      value: fmtAvg(breakdown.averages.dairy, "servings / day"),
    },
    {
      label: "Nuts / Seeds",
      value: fmtAvg(breakdown.averages.nuts, "servings / day"),
    },
    {
      label: "Water Intake",
      value:
        breakdown.averages.waterGlasses === null
          ? "No data"
          : `${breakdown.averages.waterGlasses} / ${targets.water} glasses / day`,
    },
    {
      label: "Iron / Vitamin Tablet Adherence",
      value:
        breakdown.ironAdherencePct === null
          ? "No data"
          : `${breakdown.ironDaysTaken} / ${breakdown.loggedDaysCount} logged days (${breakdown.ironAdherencePct}%)`,
    },
    {
      label: "Calcium Tablet Adherence",
      value:
        breakdown.calciumAdherencePct === null
          ? "No data"
          : `${breakdown.calciumDaysTaken} / ${breakdown.loggedDaysCount} logged days (${breakdown.calciumAdherencePct}%)`,
    },
  ];

  rows.forEach((row, idx) => {
    const rowH = 8.2;
    doc.setFillColor(idx % 2 === 0 ? 255 : 247, idx % 2 === 0 ? 255 : 243, idx % 2 === 0 ? 255 : 238);
    doc.setDrawColor(230, 223, 213);
    doc.rect(margin, y, contentWidth, rowH, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(28, 38, 35);
    doc.text(row.label, margin + 4, y + 5.6);

    doc.setFont("helvetica", "normal");
    doc.setTextColor(31, 122, 108);
    doc.text(row.value, margin + 108, y + 5.6);
    y += rowH;
  });

  // 4. Take-Away Section
  y += 7;
  doc.setFillColor(240, 253, 250); // #F0FDFA
  doc.setDrawColor(180, 228, 219);
  doc.roundedRect(margin, y, contentWidth, 26, 3, 3, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(31, 122, 108);
  doc.text("Simple Take-Away", margin + 5, y + 7);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(28, 38, 35);
  const wrapped = doc.splitTextToSize(takeaway, contentWidth - 10);
  doc.text(wrapped, margin + 5, y + 13.5);

  // 5. Footer
  const generatedAt = new Date().toLocaleString();
  doc.setDrawColor(225, 220, 212);
  doc.line(margin, 276, pageWidth - margin, 276);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(110, 125, 120);
  doc.text(`Generated on ${generatedAt}`, margin, 282);
  doc.text(
    "For wellness tracking - not a medical diagnosis",
    pageWidth - margin,
    282,
    { align: "right" }
  );

  const safeSlug = woman.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "patient";
  const filename = `nutrition-report-${safeSlug}-${daysCount}d-${breakdown.endDate}.pdf`;
  doc.save(filename);
  return filename;
}

export function buildDailySummaryShareMessage(params: {
  woman: PregnantWoman;
  asha: AshaWorker;
  todayLog: NutritionLog;
  dayScorePct: number;
  summaryLine: string;
  targets: StageTargets;
  language: AppLanguage;
}): string {
  const { woman, asha, todayLog, dayScorePct, summaryLine, targets, language } =
    params;
  const recipient =
    asha.name.trim() ||
    (language === "hi" ? "आशा" : language === "kn" ? "ಆಶಾ" : "ASHA Worker");

  if (language === "hi") {
    return [
      `नमस्ते ${recipient} दीदी,`,
      `यह ${woman.name} (${woman.village} · सप्ताह ${woman.pregnancyWeek}) का आज का पोषण सारांश है (${todayLog.date}):`,
      `• आज का पोषण स्कोर: ${dayScorePct}%`,
      `• फल: ${todayLog.fruits} | हरी सब्ज़ी: ${todayLog.greens} | दाल/अंडा: ${todayLog.protein}`,
      `• रोटी/चावल: ${todayLog.grains} | दूध/दही: ${todayLog.dairy} | मेवे: ${todayLog.nuts}`,
      `• पानी: ${todayLog.waterGlasses} / ${targets.water} गिलास`,
      `• आयरन गोली: ${todayLog.ironTaken ? "ली गई ✓" : "बाकी"} | कैल्शियम गोली: ${todayLog.calciumTaken ? "ली गई ✓" : "बाकी"}`,
      `• सारांश: ${summaryLine}`,
    ].join("\n");
  }

  if (language === "kn") {
    return [
      `ನಮಸ್ಕಾರ ${recipient} ಅವರೇ,`,
      `ಇದು ${woman.name} (${woman.village} · ವಾರ ${woman.pregnancyWeek}) ಅವರ ಇಂದಿನ ಪೋಷಣೆಯ ಸಾರಾಂಶ (${todayLog.date}):`,
      `• ಇಂದಿನ ಸ್ಕೋರ್: ${dayScorePct}%`,
      `• ಹಣ್ಣು: ${todayLog.fruits} | ಸೊಪ್ಪು: ${todayLog.greens} | ಬೇಳೆ/ಮೊಟ್ಟೆ: ${todayLog.protein}`,
      `• ರೊಟ್ಟಿ/ಅನ್ನ: ${todayLog.grains} | ಹಾಲು/ಮೊಸರು: ${todayLog.dairy} | ಬೀಜಗಳು: ${todayLog.nuts}`,
      `• ನೀರು: ${todayLog.waterGlasses} / ${targets.water} ಲೋಟ`,
      `• ಕಬ್ಬಿಣ ಮಾತ್ರೆ: ${todayLog.ironTaken ? "ತೆಗೆದುಕೊಂಡಿದೆ ✓" : "ಬಾಕಿ"} | ಕ್ಯಾಲ್ಸಿಯಂ: ${todayLog.calciumTaken ? "ತೆಗೆದುಕೊಂಡಿದೆ ✓" : "ಬಾಕಿ"}`,
      `• ಸಾರಾಂಶ: ${summaryLine}`,
    ].join("\n");
  }

  return [
    `Hello ${recipient},`,
    `Here is ${woman.name}'s daily nutrition summary (${woman.village} · Week ${woman.pregnancyWeek} · ${targets.stageLabel.en}) for ${todayLog.date}:`,
    `• Day Score: ${dayScorePct}%`,
    `• Fruits: ${todayLog.fruits} | Greens: ${todayLog.greens} | Dal/Eggs: ${todayLog.protein}`,
    `• Roti/Rice: ${todayLog.grains} | Milk/Dairy: ${todayLog.dairy} | Nuts: ${todayLog.nuts}`,
    `• Water: ${todayLog.waterGlasses} / ${targets.water} glasses`,
    `• Iron/Vitamin tablet: ${todayLog.ironTaken ? "Taken" : "Not taken yet"} | Calcium tablet: ${todayLog.calciumTaken ? "Taken" : "Not taken yet"}`,
    `• Summary: ${summaryLine}`,
  ].join("\n");
}

export function buildWhatsAppShareUrl(ashaPhone: string, message: string): string {
  const digitsOnly = ashaPhone.replace(/\D/g, "");
  const formattedPhone =
    digitsOnly.length === 10 ? `91${digitsOnly}` : digitsOnly;
  const encoded = encodeURIComponent(message);
  return formattedPhone
    ? `https://wa.me/${formattedPhone}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

