import {
  BookOpen,
  CalendarDays,
  Info,
  SearchCheck,
  SlidersHorizontal,
  UtensilsCrossed,
} from "lucide-react";
import { useState } from "react";
import type { RecipeItem } from "../data/mealPlanningData";
import type {
  AllergyType,
  AppLanguage,
  DietaryPreference,
  MealNutrientFocus,
  MealPlanningState,
  MealSlot,
  MoodCheckIn,
  NutritionLog,
  PortalTab,
  PregnantWoman,
} from "../types/maternal";
import { DailyMealPlannerView } from "./meal/DailyMealPlannerView";
import { DietaryPreferencesView } from "./meal/DietaryPreferencesView";
import { FoodSafetyCheckerView } from "./meal/FoodSafetyCheckerView";
import { NutritionInfoView } from "./meal/NutritionInfoView";
import { RecipeLibraryView } from "./meal/RecipeLibraryView";
import { WeeklyDietPlannerView } from "./meal/WeeklyDietPlannerView";

export type MealHubSubTab =
  | "today"
  | "week"
  | "recipes"
  | "safety"
  | "nutrients"
  | "preferences";

interface MealPlanningHubProps {
  woman: PregnantWoman;
  mealPlanning: MealPlanningState;
  selectedDate: string;
  onSelectDate: (isoDate: string) => void;
  moodLogs: MoodCheckIn[];
  nutritionLogs: NutritionLog[];
  language: AppLanguage;
  initialSubTab?: MealHubSubTab;
  onNavigate: (tab: PortalTab) => void;
  onMarkMealEaten: (slot: MealSlot, recipe: RecipeItem) => void;
  onSwapSlotRecipe: (slot: MealSlot, recipeId: string) => void;
  onRegeneratePlan: () => void;
  onUpdatePreferences: (
    allergies: AllergyType[],
    dietaryRestrictions: DietaryPreference[]
  ) => void;
}

export function MealPlanningHub({
  woman,
  mealPlanning,
  selectedDate,
  onSelectDate,
  moodLogs,
  nutritionLogs,
  language,
  initialSubTab = "today",
  onNavigate,
  onMarkMealEaten,
  onSwapSlotRecipe,
  onRegeneratePlan,
  onUpdatePreferences,
}: MealPlanningHubProps) {
  const [subTab, setSubTab] = useState<MealHubSubTab>(initialSubTab);
  const [recipeNutrientFilter, setRecipeNutrientFilter] = useState<
    MealNutrientFocus | "all"
  >("all");

  const jumpToNutrientRecipes = (nutrient: MealNutrientFocus) => {
    setRecipeNutrientFilter(nutrient);
    setSubTab("recipes");
  };

  const subNavItems: Array<{
    id: MealHubSubTab;
    icon: typeof CalendarDays;
    label: Record<AppLanguage, string>;
  }> = [
    {
      id: "today",
      icon: UtensilsCrossed,
      label: { en: "Today's Meals", hi: "आज का खाना", kn: "ಇಂದಿನ ಊಟ" },
    },
    {
      id: "week",
      icon: CalendarDays,
      label: { en: "Week Plan", hi: "सप्ताह योजना", kn: "ವಾರದ ಯೋಜನೆ" },
    },
    {
      id: "recipes",
      icon: BookOpen,
      label: { en: "Recipes", hi: "व्यंजन", kn: "ಅಡುಗೆಗಳು" },
    },
    {
      id: "safety",
      icon: SearchCheck,
      label: { en: "Can I Eat?", hi: "क्या खाएं?", kn: "ತಿನ್ನಬಹುದೇ?" },
    },
    {
      id: "nutrients",
      icon: Info,
      label: { en: "Nutrients", hi: "पोषक तत्व", kn: "ಪೋಷಕಾಂಶ" },
    },
    {
      id: "preferences",
      icon: SlidersHorizontal,
      label: { en: "Diet & Allergy", hi: "पसंद / एलर्जी", kn: "ಆಹಾರ / ಅಲರ್ಜಿ" },
    },
  ];

  return (
    <div className="space-y-6 pb-8">
      {/* Shared Top Nutrition Mode Switcher */}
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
          className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold text-[var(--mhc-ink-secondary)] hover:text-[var(--mhc-ink)] whitespace-nowrap cursor-pointer"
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
          className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 rounded-xl bg-white text-[#1F7A6C] shadow-sm text-sm font-bold whitespace-nowrap cursor-pointer"
        >
          {language === "hi"
            ? "भोजन और डाइट प्लान"
            : language === "kn"
              ? "ಆಹಾರ ಮತ್ತು ಡಯಟ್"
              : "Meal & Diet Plan"}
        </button>
      </div>

      {/* 6-Feature Sub-Navigation Bar */}
      <nav
        aria-label="Nutrition & Meal Planning Sections"
        className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5"
      >
        {subNavItems.map((item) => {
          const Icon = item.icon;
          const active = subTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubTab(item.id)}
              aria-current={active ? "page" : undefined}
              className={`min-h-[52px] px-3.5 py-2.5 rounded-2xl border text-sm font-bold flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? "bg-[#1F7A6C] text-white border-[#1F7A6C] shadow-sm"
                  : "bg-[#F7F3EE] text-[var(--mhc-ink)] border-[#E6DFD5] hover:border-[#1F7A6C]"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label[language]}</span>
            </button>
          );
        })}
      </nav>

      {/* Active Feature View */}
      {subTab === "today" && (
        <DailyMealPlannerView
          woman={woman}
          dailyPlan={mealPlanning.dailyMealPlan}
          weeklyFocus={mealPlanning.weeklyFocus}
          language={language}
          onMarkAsEaten={onMarkMealEaten}
          onSwapSlotRecipe={onSwapSlotRecipe}
          onRegeneratePlan={onRegeneratePlan}
          onOpenPreferences={() => setSubTab("preferences")}
        />
      )}

      {subTab === "week" && (
        <WeeklyDietPlannerView
          woman={woman}
          dailyMealPlan={mealPlanning.dailyMealPlan}
          selectedDate={selectedDate}
          onSelectDate={onSelectDate}
          moodLogs={moodLogs}
          nutritionLogs={nutritionLogs}
          language={language}
          onJumpToNutrientRecipes={jumpToNutrientRecipes}
          onOpenTodayMeals={() => setSubTab("today")}
          onOpenFoodLog={() => onNavigate("nutrition")}
        />
      )}

      {subTab === "recipes" && (
        <RecipeLibraryView
          woman={woman}
          language={language}
          selectedNutrient={recipeNutrientFilter}
          onChangeNutrientFilter={setRecipeNutrientFilter}
          onOpenPreferences={() => setSubTab("preferences")}
        />
      )}

      {subTab === "safety" && <FoodSafetyCheckerView language={language} />}

      {subTab === "nutrients" && (
        <NutritionInfoView
          woman={woman}
          language={language}
          onExploreNutrientRecipes={jumpToNutrientRecipes}
        />
      )}

      {subTab === "preferences" && (
        <DietaryPreferencesView
          woman={woman}
          language={language}
          onUpdatePreferences={onUpdatePreferences}
          onDoneNavigateToPlan={() => setSubTab("today")}
        />
      )}
    </div>
  );
}
