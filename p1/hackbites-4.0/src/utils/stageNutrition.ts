import type { AppLanguage, NutritionLog, PregnancyStage, RiskFlag } from "../types/maternal";

export type NutrientKey =
  | "calories"
  | "protein"
  | "iron"
  | "calcium"
  | "folicAcid"
  | "water";

export interface StageTargets {
  stage: PregnancyStage;
  stageLabel: Record<AppLanguage, string>;
  extraCaloriesNote: Record<AppLanguage, string>;
  calories: number; // kcal
  protein: number; // g
  iron: number; // mg
  calcium: number; // mg
  folicAcid: number; // mcg
  water: number; // glasses
}

export interface NutrientComparison {
  key: NutrientKey;
  emoji: string;
  label: Record<AppLanguage, string>;
  unit: string;
  actual: number;
  target: number;
  pct: number;
  status: "on_track" | "a_bit_low";
  whyMatters: Record<AppLanguage, string>;
}

export function resolveStageFromWeek(
  week: number,
  stage: PregnancyStage
): PregnancyStage {
  if (stage === "postpartum") return "postpartum";
  if (week <= 13) return "trimester_1";
  if (week <= 27) return "trimester_2";
  return "trimester_3";
}

export function getStageTargets(
  week: number,
  profileStage: PregnancyStage
): StageTargets {
  const effectiveStage = resolveStageFromWeek(week, profileStage);

  switch (effectiveStage) {
    case "trimester_1":
      return {
        stage: "trimester_1",
        stageLabel: {
          en: "1st Trimester",
          hi: "पहली तिमाही",
          kn: "ಮೊದಲ ತ್ರೈಮಾಸಿಕ",
        },
        extraCaloriesNote: {
          en: "+0–150 extra kcal/day · Folic acid & gentle small meals matter most",
          hi: "+0–150 अतिरिक्त कैलोरी · फोलिक एसिड और हल्का भोजन ज़रूरी है",
          kn: "+0–150 ಹೆಚ್ಚುವರಿ ಕ್ಯಾಲೋರಿ · ಫೋಲಿಕ್ ಆಸಿಡ್ ಮತ್ತು ಲಘು ಆಹಾರ ಮುಖ್ಯ",
        },
        calories: 1900,
        protein: 60,
        iron: 27,
        calcium: 1000,
        folicAcid: 400,
        water: 8,
      };
    case "trimester_2":
      return {
        stage: "trimester_2",
        stageLabel: {
          en: "2nd Trimester",
          hi: "दूसरी तिमाही",
          kn: "ಎರಡನೇ ತ್ರೈಮಾಸಿಕ",
        },
        extraCaloriesNote: {
          en: "+300–350 extra kcal/day · Extra protein, iron & calcium for baby's bones",
          hi: "+300–350 अतिरिक्त कैलोरी · शिशु की हड्डियों और खून के लिए प्रोटीन, आयरन और कैल्शियम",
          kn: "+300–350 ಹೆಚ್ಚುವರಿ ಕ್ಯಾಲೋರಿ · ಮಗುವಿನ ಬೆಳವಣಿಗೆಗೆ ಪ್ರೋಟೀನ್, ಕಬ್ಬಿಣ ಮತ್ತು ಕ್ಯಾಲ್ಸಿಯಂ",
        },
        calories: 2150,
        protein: 75,
        iron: 27,
        calcium: 1000,
        folicAcid: 400,
        water: 8,
      };
    case "trimester_3":
      return {
        stage: "trimester_3",
        stageLabel: {
          en: "3rd Trimester",
          hi: "तीसरी तिमाही",
          kn: "ಮೂರನೇ ತ್ರೈಮಾಸಿಕ",
        },
        extraCaloriesNote: {
          en: "+450–500 extra kcal/day · Higher energy & protein for rapid baby growth",
          hi: "+450–500 अतिरिक्त कैलोरी · शिशु के तेज़ विकास के लिए ज़्यादा ऊर्जा और प्रोटीन",
          kn: "+450–500 ಹೆಚ್ಚುವರಿ ಕ್ಯಾಲೋರಿ · ಮಗುವಿನ ವೇಗದ ಬೆಳವಣಿಗೆಗೆ ಹೆಚ್ಚಿನ ಶಕ್ತಿ ಮತ್ತು ಪ್ರೋಟೀನ್",
        },
        calories: 2300,
        protein: 80,
        iron: 27,
        calcium: 1000,
        folicAcid: 400,
        water: 8,
      };
    case "postpartum":
      return {
        stage: "postpartum",
        stageLabel: {
          en: "Postpartum / Breastfeeding",
          hi: "प्रसव के बाद / स्तनपान",
          kn: "ಹೆರಿಗೆ ನಂತರ / ಎದೆಹಾಲುಣಿಸುವಿಕೆ",
        },
        extraCaloriesNote: {
          en: "+400–500 extra kcal/day · Protein, calcium & water stay high for recovery & milk",
          hi: "+400–500 अतिरिक्त कैलोरी · माँ की रिकवरी और दूध के लिए प्रोटीन, कैल्शियम और पानी",
          kn: "+400–500 ಹೆಚ್ಚುವರಿ ಕ್ಯಾಲೋರಿ · ಚೇತರಿಕೆ ಮತ್ತು ಹಾಲಿಗಾಗಿ ಪ್ರೋಟೀನ್, ಕ್ಯಾಲ್ಸಿಯಂ ಮತ್ತು ನೀರು",
        },
        calories: 2250,
        protein: 80,
        iron: 20,
        calcium: 1100,
        folicAcid: 400,
        water: 10,
      };
  }
}

export function estimateNutrientsFromLog(log: NutritionLog): Record<NutrientKey, number> {
  const oilKcal = log.oilLevel === "low" ? 90 : log.oilLevel === "high" ? 260 : 160;

  const calories = Math.round(
    log.fruits * 80 +
      log.greens * 50 +
      log.protein * 160 +
      log.grains * 150 +
      log.dairy * 130 +
      log.nuts * 140 +
      log.junkFood * 180 +
      oilKcal
  );

  const protein = Math.round(
    log.protein * 10 +
      log.dairy * 8 +
      log.grains * 3 +
      log.nuts * 5 +
      log.greens * 2
  );

  const foodIron =
    log.greens * 2.5 +
    log.protein * 2.5 +
    log.grains * 1.2 +
    log.nuts * 1.5 +
    log.fruits * 0.5;
  const iron = Math.round((foodIron + (log.ironTaken ? 20 : 0)) * 10) / 10;

  const foodCalcium =
    log.dairy * 220 +
    log.greens * 80 +
    log.nuts * 60 +
    log.grains * 25 +
    log.protein * 30;
  const calcium = Math.round(foodCalcium + (log.calciumTaken ? 500 : 0));

  const foodFolic =
    log.greens * 95 +
    log.protein * 65 +
    log.fruits * 45 +
    log.nuts * 30 +
    log.grains * 20;
  const folicAcid = Math.round(foodFolic + (log.ironTaken ? 200 : 0));

  return {
    calories,
    protein,
    iron,
    calcium,
    folicAcid,
    water: log.waterGlasses,
  };
}

export function buildNutrientComparisons(
  log: NutritionLog,
  targets: StageTargets
): NutrientComparison[] {
  const est = estimateNutrientsFromLog(log);

  const makeItem = (
    key: NutrientKey,
    emoji: string,
    label: Record<AppLanguage, string>,
    unit: string,
    actual: number,
    target: number,
    whyMatters: Record<AppLanguage, string>
  ): NutrientComparison => {
    const pct = Math.min(100, Math.round((actual / Math.max(1, target)) * 100));
    return {
      key,
      emoji,
      label,
      unit,
      actual,
      target,
      pct,
      status: pct >= 70 ? "on_track" : "a_bit_low",
      whyMatters,
    };
  };

  return [
    makeItem(
      "calories",
      "🔥",
      { en: "Energy (Calories)", hi: "ऊर्जा (कैलोरी)", kn: "ಶಕ್ತಿ (ಕ್ಯಾಲೋರಿ)" },
      "kcal",
      est.calories,
      targets.calories,
      {
        en: "Extra daily energy helps baby grow steadily and keeps you from feeling weak.",
        hi: "रोज़ की अतिरिक्त ऊर्जा शिशु को बढ़ने में मदद करती है और आपको ताक़त देती है।",
        kn: "ಹೆಚ್ಚುವರಿ ಶಕ್ತಿ ಮಗುವಿನ ಬೆಳವಣಿಗೆಗೆ ಸಹಾಯ ಮಾಡುತ್ತದೆ ಮತ್ತು ನಿಮಗೆ ಬಲ ನೀಡುತ್ತದೆ.",
      }
    ),
    makeItem(
      "protein",
      "🥚",
      { en: "Protein", hi: "प्रोटीन", kn: "ಪ್ರೋಟೀನ್" },
      "g",
      est.protein,
      targets.protein,
      {
        en: "Protein from dal, eggs, milk, and nuts builds baby's muscles, skin, and brain.",
        hi: "दाल, अंडे, दूध और मेवों का प्रोटीन शिशु की मांसपेशियों और दिमाग को बनाता है।",
        kn: "ಬೇಳೆ, ಮೊಟ್ಟೆ, ಹಾಲು ಮತ್ತು ಬೀಜಗಳ ಪ್ರೋಟೀನ್ ಮಗುವಿನ ಸ್ನಾಯು ಮತ್ತು ಮೆದುಳನ್ನು ಬೆಳೆಸುತ್ತದೆ.",
      }
    ),
    makeItem(
      "iron",
      "🥬",
      { en: "Iron", hi: "आयरन (लौह)", kn: "ಕಬ್ಬಿಣಾಂಶ" },
      "mg",
      est.iron,
      targets.iron,
      {
        en: "Iron helps make the extra blood your body needs during pregnancy and helps prevent tiredness.",
        hi: "आयरन शरीर में ज़रूरी अतिरिक्त खून बनाने में मदद करता है और थकान कम करता है।",
        kn: "ಗರ್ಭಾವಸ್ಥೆಯಲ್ಲಿ ದೇಹಕ್ಕೆ ಬೇಕಾದ ಹೆಚ್ಚುವರಿ ರಕ್ತವನ್ನು ತಯಾರಿಸಲು ಮತ್ತು ಆಯಾಸ ತಡೆಯಲು ಕಬ್ಬಿಣಾಂಶ ಸಹಾಯ ಮಾಡುತ್ತದೆ.",
      }
    ),
    makeItem(
      "calcium",
      "🥛",
      { en: "Calcium", hi: "कैल्शियम", kn: "ಕ್ಯಾಲ್ಸಿಯಂ" },
      "mg",
      est.calcium,
      targets.calcium,
      {
        en: "Calcium builds baby's strong bones and teeth while protecting your own bones.",
        hi: "कैल्शियम शिशु की मज़बूत हड्डियों और दाँतों के साथ आपकी हड्डियों की रक्षा करता है।",
        kn: "ಕ್ಯಾಲ್ಸಿಯಂ ಮಗುವಿನ ಮೂಳೆ ಮತ್ತು ಹಲ್ಲುಗಳನ್ನು ಬಲಪಡಿಸುತ್ತದೆ ಹಾಗೂ ನಿಮ್ಮ ಮೂಳೆಗಳನ್ನು ರಕ್ಷಿಸುತ್ತದೆ.",
      }
    ),
    makeItem(
      "folicAcid",
      "🌱",
      { en: "Folic Acid", hi: "फोलिक एसिड", kn: "ಫೋಲಿಕ್ ಆಸಿಡ್" },
      "mcg",
      est.folicAcid,
      targets.folicAcid,
      {
        en: "Folic acid from greens, dal, fruits, and tablets supports baby's healthy spine and brain.",
        hi: "हरी सब्ज़ियों, दाल और गोली का फोलिक एसिड शिशु के दिमाग और रीढ़ को स्वस्थ रखता है।",
        kn: "ಹಸಿರು ಸೊಪ್ಪು, ಬೇಳೆ ಮತ್ತು ಮಾತ್ರೆಯ ಫೋಲಿಕ್ ಆಸಿಡ್ ಮಗುವಿನ ಮೆದುಳು ಮತ್ತು ಬೆನ್ನುಹುರಿಗೆ ಒಳ್ಳೆಯದು.",
      }
    ),
    makeItem(
      "water",
      "💧",
      { en: "Water", hi: "पानी", kn: "ನೀರು" },
      "glasses",
      est.water,
      targets.water,
      {
        en: "Drinking enough water keeps you cool, eases swelling, and carries nutrients to baby.",
        hi: "पर्याप्त पानी पीने से सूजन कम रहती है और शिशु तक पोषण आसानी से पहुँचता है।",
        kn: "ಸಾಕಷ್ಟು ನೀರು ಕುಡಿಯುವುದರಿಂದ ಊತ ಕಡಿಮೆಯಾಗುತ್ತದೆ ಮತ್ತು ಮಗುವಿಗೆ ಪೋಷಣೆ ತಲುಪುತ್ತದೆ.",
      }
    ),
  ];
}

export function generateStageGapTip(
  comparisons: NutrientComparison[],
  log: NutritionLog,
  language: AppLanguage
): string {
  const lowest = [...comparisons].sort((a, b) => a.pct - b.pct)[0];
  if (!lowest || lowest.pct >= 75) {
    return {
      en: "You are right on track for your stage today! Keep sipping water and resting comfortably.",
      hi: "आप आज अपने चरण के अनुसार बहुत अच्छा पोषण ले रही हैं! पानी पीती रहें और आराम करें।",
      kn: "ನಿಮ್ಮ ಹಂತಕ್ಕೆ ತಕ್ಕಂತೆ ಇಂದು ನೀವು ಚೆನ್ನಾಗಿ ಪೋಷಣೆ ಪಡೆದಿದ್ದೀರಿ! ನೀರು ಕುಡಿಯುತ್ತಾ ವಿಶ್ರಾಂತಿ ಪಡೆಯಿರಿ.",
    }[language];
  }

  switch (lowest.key) {
    case "iron":
      return log.ironTaken
        ? {
            en: "You're a bit low on iron today — try adding one more serving of greens or dal.",
            hi: "आज आयरन थोड़ा कम है — थोड़ी हरी सब्ज़ी या एक कटोरी दाल और लें।",
            kn: "ಇಂದು ಕಬ್ಬಿಣಾಂಶ ಸ್ವಲ್ಪ ಕಡಿಮೆ ಇದೆ — ಇನ್ನೊಂದು ಬಾರಿ ಸೊಪ್ಪು ಅಥವಾ ಬೇಳೆ ಸೇವಿಸಿ.",
          }[language]
        : {
            en: "You're low on iron today — take your small iron tablet after food or add greens and dal.",
            hi: "आज आयरन थोड़ा कम है — खाने के बाद आयरन की गोली लें या हरी सब्ज़ी और दाल खाएं।",
            kn: "ಇಂದು ಕಬ್ಬಿಣಾಂಶ ಕಡಿಮೆ ಇದೆ — ಊಟದ ನಂತರ ಕಬ್ಬಿಣಾಂಶದ ಮಾತ್ರೆ ತೆಗೆದುಕೊಳ್ಳಿ ಅಥವಾ ಸೊಪ್ಪು ತಿನ್ನಿ.",
          }[language];
    case "calcium":
      return log.calciumTaken
        ? {
            en: "You're a bit low on calcium today — try a warm glass of milk, curd, or greens.",
            hi: "आज कैल्शियम थोड़ा कम है — एक गिलास दूध, दही या हरी सब्ज़ी लें।",
            kn: "ಇಂದು ಕ್ಯಾಲ್ಸಿಯಂ ಸ್ವಲ್ಪ ಕಡಿಮೆ ಇದೆ — ಒಂದು ಲೋಟ ಹಾಲು, ಮೊಸರು ಅಥವಾ ಸೊಪ್ಪು ಸೇವಿಸಿ.",
          }[language]
        : {
            en: "You're a bit low on calcium — a glass of milk or curd and your calcium tablet will help.",
            hi: "आज कैल्शियम थोड़ा कम है — एक गिलास दूध या दही और कैल्शियम की गोली मदद करेगी।",
            kn: "ಇಂದು ಕ್ಯಾಲ್ಸಿಯಂ ಸ್ವಲ್ಪ ಕಡಿಮೆ ಇದೆ — ಒಂದು ಲೋಟ ಹಾಲು ಮತ್ತು ಕ್ಯಾಲ್ಸಿಯಂ ಮಾತ್ರೆ ಸಹಾಯ ಮಾಡುತ್ತದೆ.",
          }[language];
    case "protein":
      return {
        en: "You're a little low on protein today — try adding a bowl of dal, an egg, or a handful of nuts.",
        hi: "आज प्रोटीन थोड़ा कम है — एक कटोरी दाल, अंडा या थोड़े मेवे खाना अच्छा रहेगा।",
        kn: "ಇಂದು ಪ್ರೋಟೀನ್ ಸ್ವಲ್ಪ ಕಡಿಮೆ ಇದೆ — ಒಂದು ಬಟ್ಟಲು ಬೇಳೆ, ಮೊಟ್ಟೆ ಅಥವಾ ಬೀಜಗಳನ್ನು ಸೇವಿಸಿ.",
      }[language];
    case "water":
      return {
        en: "Try taking a few extra sips of water now — keeping a glass nearby makes it easy.",
        hi: "अब थोड़े और घूँट पानी पिएं — पास में गिलास रखने से याद रहता है।",
        kn: "ಈಗ ಇನ್ನೂ ಸ್ವಲ್ಪ ನೀರು ಕುಡಿಯಿರಿ — ಹತ್ತಿರದಲ್ಲಿ ಲೋಟ ಇಟ್ಟುಕೊಂಡರೆ ಸುಲಭವಾಗುತ್ತದೆ.",
      }[language];
    case "folicAcid":
      return {
        en: "Adding a serving of leafy greens or fruit today gives baby extra folic acid.",
        hi: "आज थोड़ी हरी पत्तेदार सब्ज़ी या फल खाने से शिशु को अच्छा फोलिक एसिड मिलेगा।",
        kn: "ಇಂದು ಸ್ವಲ್ಪ ಹಸಿರು ಸೊಪ್ಪು ಅಥವಾ ಹಣ್ಣು ತಿಂದರೆ ಮಗುವಿಗೆ ಉತ್ತಮ ಫೋಲಿಕ್ ಆಸಿಡ್ ಸಿಗುತ್ತದೆ.",
      }[language];
    case "calories":
      return {
        en: "Your body needs extra gentle energy right now — add a snack like fruit, nuts, or roti with dal.",
        hi: "अभी आपके शरीर को थोड़ी और ऊर्जा चाहिए — फल, मेवे या दाल-रोटी का हल्का नाश्ता लें।",
        kn: "ಈಗ ನಿಮ್ಮ ದೇಹಕ್ಕೆ ಸ್ವಲ್ಪ ಹೆಚ್ಚಿನ ಶಕ್ತಿ ಬೇಕು — ಹಣ್ಣು, ಬೀಜ ಅಥವಾ ಬೇಳೆ-ರೊಟ್ಟಿ ಸೇವಿಸಿ.",
      }[language];
  }
}

export function computeDailyNutritionScorePct(
  log: NutritionLog,
  targets: StageTargets
): number {
  const comps = buildNutrientComparisons(log, targets);
  const avg = comps.reduce((sum, c) => sum + c.pct, 0) / comps.length;
  return Math.round(avg);
}

/**
 * Quietly checks if any key nutrient has been consistently very low (<45%) over
 * 3+ recent days and creates a gentle ASHA-visible RiskFlag without ever showing
 * scary labels to the mother.
 */
export function detectConsistentNutritionGap(
  logs: NutritionLog[],
  week: number,
  stage: PregnancyStage,
  patientId: string
): RiskFlag | null {
  const sorted = [...logs]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-4);
  if (sorted.length < 3) return null;

  const targets = getStageTargets(week, stage);
  const trackedKeys: NutrientKey[] = ["iron", "calcium", "protein", "water"];

  for (const key of trackedKeys) {
    let lowDays = 0;
    for (const log of sorted) {
      const comps = buildNutrientComparisons(log, targets);
      const match = comps.find((c) => c.key === key);
      if (match && match.pct < 45) lowDays += 1;
    }

    if (lowDays >= 3) {
      const todayIso = new Date().toISOString().slice(0, 10);
      return {
        id: `flag_auto_nut_${key}_${todayIso}`,
        patientId,
        createdAt: todayIso,
        source: "nutrition",
        severity: "moderate",
        category: key === "water" ? "hydration" : "nutrition",
        summaryForAsha: `Consistent low ${key} (<45% stage target) across ${lowDays} of last ${sorted.length} logged days.`,
        gentleNudgeForMother:
          key === "iron"
            ? "A little extra greens, dal, or your daily iron tablet will give you steady energy this week."
            : key === "calcium"
              ? "Try enjoying a cup of milk or curd each day alongside your calcium tablet."
              : key === "protein"
                ? "Adding a small bowl of dal, paneer, or an egg helps baby grow strong this week."
                : "Keeping a water bottle near where you rest helps you stay comfortably hydrated.",
        resolved: false,
        selfReported: false,
      };
    }
  }

  return null;
}
