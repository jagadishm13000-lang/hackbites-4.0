import {
  FOOD_SAFETY_LIST,
  SAMPLE_RECIPES,
  type FoodSafetyEntry,
  type RecipeItem,
} from "../data/mealPlanningData";
import type {
  AllergyType,
  AppLanguage,
  DailyMealPlan,
  DietaryPreference,
  MealNutrientFocus,
  MealPlanningState,
  MealSlot,
  NutritionLog,
  PregnancyStage,
  PregnantWoman,
  WeeklyFocusItem,
} from "../types/maternal";
import {
  computeDailyNutritionScorePct,
  getStageTargets,
} from "./stageNutrition";

export function getLocalIsoDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getStartOfCalendarWeek(date: Date = new Date()): Date {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const jsDay = copy.getDay(); // 0=Sun, 1=Mon...6=Sat
  const diffToMon = jsDay === 0 ? -6 : 1 - jsDay;
  copy.setDate(copy.getDate() + diffToMon);
  return copy;
}

const NUTRIENT_DAY_LABELS: Record<
  MealNutrientFocus,
  Record<AppLanguage, string>
> = {
  iron: {
    en: "Iron-rich day",
    hi: "आयरन से भरपूर दिन",
    kn: "ಕಬ್ಬಿಣಾಂಶದ ದಿನ",
  },
  calcium: {
    en: "Calcium-rich day",
    hi: "कैल्शियम से भरपूर दिन",
    kn: "ಕ್ಯಾಲ್ಸಿಯಂ ದಿನ",
  },
  protein: {
    en: "Protein-power day",
    hi: "प्रोटीन से भरपूर दिन",
    kn: "ಪ್ರೋಟೀನ್ ದಿನ",
  },
  folate: {
    en: "Folate & greens day",
    hi: "फोलेट और हरी सब्ज़ी का दिन",
    kn: "ಫೋಲೇಟ್ ಮತ್ತು ಸೊಪ್ಪಿನ ದಿನ",
  },
  dha: {
    en: "Brain-healthy DHA day",
    hi: "दिमाग के लिए डीएचए दिन",
    kn: "ಮೆದುಳಿಗೆ ಡಿಹೆಚ್ಎ ದಿನ",
  },
  vitamin_d: {
    en: "Sunshine & Vitamin D day",
    hi: "धूप और विटामिन डी का दिन",
    kn: "ವಿಟಮಿನ್ ಡಿ ದಿನ",
  },
};

export const NUTRIENT_BADGE_META: Record<
  MealNutrientFocus,
  { emoji: string; label: Record<AppLanguage, string> }
> = {
  iron: { emoji: "🥬", label: { en: "Iron", hi: "आयरन", kn: "ಕಬ್ಬಿಣಾಂಶ" } },
  calcium: { emoji: "🥛", label: { en: "Calcium", hi: "कैल्शियम", kn: "ಕ್ಯಾಲ್ಸಿಯಂ" } },
  protein: { emoji: "🥚", label: { en: "Protein", hi: "प्रोटीन", kn: "ಪ್ರೋಟೀನ್" } },
  folate: { emoji: "🌱", label: { en: "Folate", hi: "फोलेट", kn: "ಫೋಲೇಟ್" } },
  dha: { emoji: "🧠", label: { en: "DHA", hi: "डीएचए", kn: "ಡಿಹೆಚ್ಎ" } },
  vitamin_d: { emoji: "☀️", label: { en: "Vitamin D", hi: "विटामिन डी", kn: "ವಿಟಮಿನ್ ಡಿ" } },
};

const TRIMESTER_WEEKLY_FOCUS: Record<
  1 | 2 | 3 | "postpartum",
  MealNutrientFocus[]
> = {
  1: ["folate", "iron", "protein", "calcium", "folate", "vitamin_d", "dha"],
  2: ["iron", "protein", "calcium", "dha", "folate", "vitamin_d", "iron"],
  3: ["protein", "calcium", "iron", "dha", "vitamin_d", "protein", "calcium"],
  postpartum: [
    "iron",
    "calcium",
    "protein",
    "dha",
    "vitamin_d",
    "folate",
    "calcium",
  ],
};

const WEEKDAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function buildWeeklyFocus(
  todayDate: Date,
  trimester: 1 | 2 | 3 | "postpartum",
  language: AppLanguage = "en"
): WeeklyFocusItem[] {
  const monday = getStartOfCalendarWeek(todayDate);
  const rotation = TRIMESTER_WEEKLY_FOCUS[trimester];

  return Array.from({ length: 7 }).map((_, idx) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + idx);
    const focus = rotation[idx];
    return {
      day: WEEKDAY_SHORT[idx],
      date: getLocalIsoDate(d),
      dayIndex: idx,
      nutrientFocus: focus,
      label: NUTRIENT_DAY_LABELS[focus][language],
    };
  });
}

export function filterRecipesForWoman(
  recipes: RecipeItem[],
  allergies: AllergyType[],
  dietaryRestrictions: DietaryPreference[]
): RecipeItem[] {
  return recipes.filter((recipe) => {
    const hasBlockedAllergen = recipe.allergens.some((a) =>
      allergies.includes(a)
    );
    if (hasBlockedAllergen) return false;

    for (const diet of dietaryRestrictions) {
      if (diet === "vegan" && !recipe.isVegan) return false;
      if (diet === "vegetarian" && !recipe.isVegetarian) return false;
      if (diet === "jain" && !recipe.isJain) return false;
      if (diet === "eggetarian" && !recipe.isEggetarian) return false;
    }

    return true;
  });
}

function hashSeed(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i += 1) {
    h = (h * 31 + input.charCodeAt(i)) >>> 0;
  }
  return h;
}

export function getSafeRecipesForSlot(
  slot: MealSlot,
  trimester: 1 | 2 | 3 | "postpartum",
  allergies: AllergyType[],
  dietaryRestrictions: DietaryPreference[],
  recipes: RecipeItem[] = SAMPLE_RECIPES
): RecipeItem[] {
  const dietFiltered = filterRecipesForWoman(
    recipes,
    allergies,
    dietaryRestrictions
  );
  const slotAndTrimester = dietFiltered.filter(
    (r) => r.mealTypes.includes(slot) && r.trimesters.includes(trimester)
  );
  if (slotAndTrimester.length > 0) return slotAndTrimester;

  const slotOnly = dietFiltered.filter((r) => r.mealTypes.includes(slot));
  if (slotOnly.length > 0) return slotOnly;

  if (dietFiltered.length > 0) return dietFiltered;

  // Absolute fallback if extreme allergy/diet combination leaves 0 matches
  const fallbackSlot = recipes.filter((r) => r.mealTypes.includes(slot));
  return fallbackSlot.length > 0 ? fallbackSlot : recipes;
}

export function generateDailyMealPlan(
  todayIso: string,
  pregnancyWeek: number,
  trimester: 1 | 2 | 3 | "postpartum",
  allergies: AllergyType[],
  dietaryRestrictions: DietaryPreference[],
  variationSeed = 0,
  recipes: RecipeItem[] = SAMPLE_RECIPES
): DailyMealPlan {
  const todayObj = new Date(`${todayIso}T00:00:00`);
  const dayOfWeek = Number.isNaN(todayObj.getTime())
    ? 0
    : (todayObj.getDay() + 6) % 7;
  const targetFocus = TRIMESTER_WEEKLY_FOCUS[trimester][dayOfWeek];

  const slots: MealSlot[] = ["breakfast", "lunch", "snack", "dinner"];
  const chosenIds = new Set<string>();
  const result: Record<MealSlot, string> = {
    breakfast: recipes[0].id,
    lunch: recipes[0].id,
    snack: recipes[0].id,
    dinner: recipes[0].id,
  };

  slots.forEach((slot, slotIdx) => {
    const candidates = getSafeRecipesForSlot(
      slot,
      trimester,
      allergies,
      dietaryRestrictions,
      recipes
    );

    // Prioritize today's nutrient focus & avoid duplicate recipes in same day if alternatives exist
    const focusMatches = candidates.filter((r) =>
      r.nutrients.includes(targetFocus)
    );
    const pool = focusMatches.length > 0 ? focusMatches : candidates;
    const distinctPool = pool.filter((r) => !chosenIds.has(r.id));
    const finalPool = distinctPool.length > 0 ? distinctPool : pool;

    const seed = hashSeed(
      `${todayIso}-${trimester}-${pregnancyWeek}-${slot}-${variationSeed}-${slotIdx}`
    );
    const picked = finalPool[seed % finalPool.length] || candidates[0];
    result[slot] = picked.id;
    chosenIds.add(picked.id);
  });

  return {
    breakfast: result.breakfast,
    lunch: result.lunch,
    snack: result.snack,
    dinner: result.dinner,
    eaten: [],
    variationSeed,
  };
}

export function buildMealPlanningState(
  woman: PregnantWoman,
  todayDate: Date = new Date(),
  language: AppLanguage = "en",
  existing?: MealPlanningState
): MealPlanningState {
  const todayIso = getLocalIsoDate(todayDate);
  const allergies = woman.allergies || [];
  const dietaryRestrictions = woman.dietaryRestrictions || [];
  const weeklyFocus = buildWeeklyFocus(todayDate, woman.trimester, language);

  const sameDay = existing && existing.date === todayIso;
  const sameProfile =
    existing &&
    existing.pregnancyWeek === woman.pregnancyWeek &&
    existing.trimester === woman.trimester &&
    JSON.stringify(existing.allergies || []) === JSON.stringify(allergies) &&
    JSON.stringify(existing.dietaryRestrictions || []) ===
      JSON.stringify(dietaryRestrictions);

  if (sameDay && sameProfile && existing.dailyMealPlan) {
    return {
      ...existing,
      weeklyFocus,
    };
  }

  const dailyMealPlan = generateDailyMealPlan(
    todayIso,
    woman.pregnancyWeek,
    woman.trimester,
    allergies,
    dietaryRestrictions,
    sameDay ? existing?.dailyMealPlan?.variationSeed || 0 : 0
  );

  return {
    patientId: woman.id,
    date: todayIso,
    pregnancyWeek: woman.pregnancyWeek,
    trimester: woman.trimester,
    allergies,
    dietaryRestrictions,
    dailyMealPlan,
    weeklyFocus,
  };
}

export interface WeekComparisonSummary {
  thisWeekLoggedDays: number;
  lastWeekLoggedDays: number;
  thisWeekAvgPct: number;
  lastWeekAvgPct: number;
  deltaPct: number;
}

export function computeThisVsLastWeek(
  nutritionLogs: NutritionLog[],
  todayDate: Date,
  pregnancyWeek: number,
  stage: PregnancyStage
): WeekComparisonSummary {
  const targets = getStageTargets(pregnancyWeek, stage);
  const thisMonday = getStartOfCalendarWeek(todayDate);
  const lastMonday = new Date(thisMonday);
  lastMonday.setDate(thisMonday.getDate() - 7);

  const thisWeekDates = new Set<string>();
  const lastWeekDates = new Set<string>();
  for (let i = 0; i < 7; i += 1) {
    const d1 = new Date(thisMonday);
    d1.setDate(thisMonday.getDate() + i);
    thisWeekDates.add(getLocalIsoDate(d1));

    const d2 = new Date(lastMonday);
    d2.setDate(lastMonday.getDate() + i);
    lastWeekDates.add(getLocalIsoDate(d2));
  }

  const isMeaningfulLog = (log: NutritionLog) =>
    log.fruits +
      log.greens +
      log.protein +
      log.grains +
      log.dairy +
      log.nuts +
      log.waterGlasses >
    0;

  const thisWeekLogs = nutritionLogs.filter(
    (l) => thisWeekDates.has(l.date) && isMeaningfulLog(l)
  );
  const lastWeekLogs = nutritionLogs.filter(
    (l) => lastWeekDates.has(l.date) && isMeaningfulLog(l)
  );

  const avgOf = (logs: NutritionLog[]) => {
    if (logs.length === 0) return 0;
    const sum = logs.reduce(
      (acc, l) => acc + computeDailyNutritionScorePct(l, targets),
      0
    );
    return Math.round(sum / logs.length);
  };

  const thisWeekAvgPct = avgOf(thisWeekLogs);
  const lastWeekAvgPct = avgOf(lastWeekLogs);

  return {
    thisWeekLoggedDays: thisWeekLogs.length,
    lastWeekLoggedDays: lastWeekLogs.length,
    thisWeekAvgPct,
    lastWeekAvgPct,
    deltaPct: thisWeekAvgPct - lastWeekAvgPct,
  };
}

export function searchFoodSafety(
  query: string,
  list: FoodSafetyEntry[] = FOOD_SAFETY_LIST
): FoodSafetyEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return list;

  const scored = list
    .map((entry) => {
      const nameLower = entry.name.toLowerCase();
      let score = 0;
      if (nameLower === q) score = 100;
      else if (nameLower.startsWith(q)) score = 80;
      else if (nameLower.includes(q)) score = 60;
      else if (entry.keywords.some((kw) => kw.toLowerCase() === q)) score = 90;
      else if (entry.keywords.some((kw) => kw.toLowerCase().includes(q))) score = 55;
      else if (
        q.split(/\s+/).some((word) => word.length >= 3 && (nameLower.includes(word) || entry.keywords.some((kw) => kw.includes(word))))
      ) {
        score = 35;
      }
      return { entry, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.map((s) => s.entry);
}

export function getRecipeById(
  id: string,
  recipes: RecipeItem[] = SAMPLE_RECIPES
): RecipeItem {
  return recipes.find((r) => r.id === id) || recipes[0];
}
