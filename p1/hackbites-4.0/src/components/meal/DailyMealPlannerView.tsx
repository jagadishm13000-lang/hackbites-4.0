import {
  ArrowLeftRight,
  Check,
  CheckCircle2,
  Clock,
  RefreshCw,
  X,
} from "lucide-react";
import { useState } from "react";
import type { RecipeItem } from "../../data/mealPlanningData";
import type {
  AppLanguage,
  DailyMealPlan,
  MealSlot,
  PregnantWoman,
  WeeklyFocusItem,
} from "../../types/maternal";
import {
  NUTRIENT_BADGE_META,
  getLocalIsoDate,
  getRecipeById,
  getSafeRecipesForSlot,
} from "../../utils/mealPlanner";
import { SpeakButton } from "../SpeakButton";

interface DailyMealPlannerViewProps {
  woman: PregnantWoman;
  dailyPlan: DailyMealPlan;
  weeklyFocus: WeeklyFocusItem[];
  language: AppLanguage;
  onMarkAsEaten: (slot: MealSlot, recipe: RecipeItem) => void;
  onSwapSlotRecipe: (slot: MealSlot, recipeId: string) => void;
  onRegeneratePlan: () => void;
  onOpenPreferences: () => void;
}

const SLOT_META: Array<{
  slot: MealSlot;
  emoji: string;
  label: Record<AppLanguage, string>;
}> = [
  { slot: "breakfast", emoji: "🌅", label: { en: "Breakfast", hi: "सुबह का नाश्ता", kn: "ಬೆಳಗಿನ ತಿಂಡಿ" } },
  { slot: "lunch", emoji: "☀️", label: { en: "Lunch", hi: "दोपहर का खाना", kn: "ಮಧ್ಯಾಹ್ನದ ಊಟ" } },
  { slot: "snack", emoji: "🍵", label: { en: "Afternoon Snack", hi: "शाम का नाश्ता", kn: "ಸಂಜೆ ತಿಂಡಿ" } },
  { slot: "dinner", emoji: "🌙", label: { en: "Dinner", hi: "रात का खाना", kn: "ರಾತ್ರಿ ಊಟ" } },
];

export function DailyMealPlannerView({
  woman,
  dailyPlan,
  weeklyFocus,
  language,
  onMarkAsEaten,
  onSwapSlotRecipe,
  onRegeneratePlan,
  onOpenPreferences,
}: DailyMealPlannerViewProps) {
  const [swappingSlot, setSwappingSlot] = useState<MealSlot | null>(null);
  const todayIso = getLocalIsoDate(new Date());
  const todayFocus = weeklyFocus.find((w) => w.date === todayIso);
  const focusMeta = todayFocus
    ? NUTRIENT_BADGE_META[todayFocus.nutrientFocus]
    : null;

  const eatenCount = dailyPlan.eaten.length;
  const headerTitle =
    language === "hi"
      ? "आज की भोजन योजना"
      : language === "kn"
        ? "ಇಂದಿನ ಊಟದ ಯೋಜನೆ"
        : "Today's Meal Plan";

  const speakList = SLOT_META.map((m) => {
    const rec = getRecipeById(dailyPlan[m.slot]);
    return `${m.label[language]}: ${rec.name}`;
  }).join(". ");

  const activeFiltersCount =
    (woman.allergies?.length || 0) + (woman.dietaryRestrictions?.length || 0);

  const swapOptions = swappingSlot
    ? getSafeRecipesForSlot(
        swappingSlot,
        woman.trimester,
        woman.allergies || [],
        woman.dietaryRestrictions || []
      )
    : [];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="mhc-card p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[#1F7A6C]">
            <span>{todayIso}</span>
            {todayFocus && focusMeta && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  {focusMeta.emoji} {todayFocus.label}
                </span>
              </>
            )}
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-[var(--mhc-ink)]">
            {headerTitle}
          </h2>
          <p className="text-sm text-[var(--mhc-ink-secondary)]">
            {language === "hi"
              ? `आज के ${eatenCount} / 4 भोजन पूरे हुए। खाने पर "खा लिया" दबाएं — यह अपने आप आपके फूड लॉग में जुड़ जाएगा।`
              : language === "kn"
                ? `ಇಂದು ${eatenCount} / 4 ಊಟ ಪೂರ್ಣವಾಗಿದೆ. "ತಿಂದಿದ್ದೇನೆ" ಒತ್ತಿದರೆ ಆಹಾರ ಲಾಗ್‌ಗೆ ಸೇರುತ್ತದೆ.`
                : `${eatenCount} of 4 meals eaten today · Tapping "Mark as Eaten" also logs servings to your food tracker.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <SpeakButton text={`${headerTitle}. ${speakList}`} language={language} />
          <button
            type="button"
            onClick={onRegeneratePlan}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#F7F3EE] hover:bg-[#ECE5DC] border border-[#DFD7CC] text-sm font-semibold text-[var(--mhc-ink)] inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className="w-4 h-4 text-[#1F7A6C] shrink-0" />
            <span>
              {language === "hi"
                ? "नया प्लान बनाएं"
                : language === "kn"
                  ? "ಹೊಸ ಯೋಜನೆ"
                  : "Regenerate Day's Plan"}
            </span>
          </button>
        </div>
      </section>

      {activeFiltersCount > 0 && (
        <div className="p-4 rounded-2xl bg-[#F0FDFA] border border-[#CCFBF1] flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-medium text-[var(--mhc-ink)]">
            {language === "hi"
              ? "आपकी एलर्जी और भोजन पसंद के अनुसार सुरक्षित व्यंजन चुने गए हैं।"
              : language === "kn"
                ? "ನಿಮ್ಮ ಅಲರ್ಜಿ ಮತ್ತು ಆಹಾರ ಪದ್ಧತಿಗೆ ತಕ್ಕಂತೆ ಸುರಕ್ಷಿತ ಆಹಾರ ಆಯ್ಕೆಯಾಗಿದೆ."
                : "Filtered safely for your saved allergies & food preferences."}
          </p>
          <button
            type="button"
            onClick={onOpenPreferences}
            className="min-h-[44px] px-3 py-1.5 rounded-xl text-sm font-bold text-[#1F7A6C] hover:underline cursor-pointer"
          >
            {language === "hi"
              ? "पसंद बदलें →"
              : language === "kn"
                ? "ಬದಲಾಯಿಸಿ →"
                : "Edit preferences →"}
          </button>
        </div>
      )}

      {/* 4 Meal Slot Cards */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {SLOT_META.map(({ slot, emoji, label }) => {
          const recipe = getRecipeById(dailyPlan[slot]);
          const isEaten = dailyPlan.eaten.includes(slot);

          return (
            <article
              key={slot}
              className={`p-5 rounded-2xl border transition-colors flex flex-col justify-between gap-4 ${
                isEaten
                  ? "bg-[#F0FDFA] border-[#1F7A6C]"
                  : "bg-[#F7F3EE] border-[#E6DFD5]"
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wide text-[#1F7A6C] inline-flex items-center gap-1.5">
                    <span aria-hidden="true">{emoji}</span>
                    <span>{label[language]}</span>
                  </span>

                  <span className="text-xs font-semibold text-[var(--mhc-ink-secondary)] inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>{recipe.prepMinutes} min</span>
                  </span>
                </div>

                <div className="flex items-start gap-3.5">
                  <span className="text-4xl leading-none shrink-0" aria-hidden="true">
                    {recipe.emoji}
                  </span>
                  <div>
                    <h3 className="text-lg font-bold text-[var(--mhc-ink)] leading-snug">
                      {recipe.name}
                    </h3>
                    <p className="text-sm text-[var(--mhc-ink-secondary)] mt-1">
                      {recipe.benefit}
                    </p>
                    <p className="text-xs font-semibold text-[#1F7A6C] mt-1.5">
                      {recipe.nutrients
                        .map(
                          (n) =>
                            `${NUTRIENT_BADGE_META[n].emoji} ${NUTRIENT_BADGE_META[n].label[language]}`
                        )
                        .join(" · ")}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-black/5">
                <button
                  type="button"
                  onClick={() => onMarkAsEaten(slot, recipe)}
                  disabled={isEaten}
                  className={`flex-1 min-h-[44px] px-4 py-2.5 rounded-xl font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors ${
                    isEaten
                      ? "bg-[#15803D] text-white cursor-default"
                      : "bg-[#1F7A6C] hover:bg-[#176357] text-white cursor-pointer"
                  }`}
                >
                  {isEaten ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>
                        {language === "hi"
                          ? "खा लिया गया ✓"
                          : language === "kn"
                            ? "ತಿಂದಿದ್ದೇನೆ ✓"
                            : "Eaten & Logged"}
                      </span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4 shrink-0" />
                      <span>
                        {language === "hi"
                          ? "खा लिया"
                          : language === "kn"
                            ? "ತಿಂದಿದ್ದೇನೆ"
                            : "Mark as Eaten"}
                      </span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setSwappingSlot(slot)}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white hover:bg-[#FAF9F6] border border-[#D8D1C7] text-sm font-semibold text-[var(--mhc-ink)] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeftRight className="w-4 h-4 text-[#1F7A6C] shrink-0" />
                  <span>
                    {language === "hi"
                      ? "बदलें"
                      : language === "kn"
                        ? "ಬದಲಿಸಿ"
                        : "Swap"}
                  </span>
                </button>
              </div>
            </article>
          );
        })}
      </section>

      {/* Swap Modal */}
      {swappingSlot && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Swap meal recipe"
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
        >
          <div className="w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-3xl bg-white border border-[var(--mhc-border)] p-5 sm:p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-xl font-bold text-[var(--mhc-ink)]">
                {language === "hi"
                  ? "दूसरा सुरक्षित भोजन चुनें"
                  : language === "kn"
                    ? "ಬೇರೆ ಸುರಕ್ಷಿತ ಆಹಾರ ಆರಿಸಿ"
                    : "Choose a Safe Swap"}
              </h3>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setSwappingSlot(null)}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-[#F7F3EE] flex items-center justify-center text-[var(--mhc-ink)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2.5">
              {swapOptions.map((option) => {
                const isSelected = dailyPlan[swappingSlot] === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => {
                      onSwapSlotRecipe(swappingSlot, option.id);
                      setSwappingSlot(null);
                    }}
                    className={`w-full min-h-[60px] p-4 rounded-2xl border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-[#F0FDFA] border-[#1F7A6C]"
                        : "bg-[#F7F3EE] border-[#E6DFD5] hover:border-[#1F7A6C]"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="text-3xl shrink-0" aria-hidden="true">
                        {option.emoji}
                      </span>
                      <div className="min-w-0">
                        <div className="font-bold text-base text-[var(--mhc-ink)]">
                          {option.name}
                        </div>
                        <div className="text-xs text-[var(--mhc-ink-secondary)]">
                          {option.benefit}
                        </div>
                      </div>
                    </div>
                    {isSelected && (
                      <CheckCircle2 className="w-5 h-5 text-[#1F7A6C] shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
