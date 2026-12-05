import { ChevronDown, ChevronUp, Clock, ShieldCheck } from "lucide-react";
import { useMemo, useState } from "react";
import { SAMPLE_RECIPES } from "../../data/mealPlanningData";
import type {
  AppLanguage,
  MealNutrientFocus,
  MealSlot,
  PregnantWoman,
} from "../../types/maternal";
import {
  NUTRIENT_BADGE_META,
  filterRecipesForWoman,
} from "../../utils/mealPlanner";
import { SpeakButton } from "../SpeakButton";

interface RecipeLibraryViewProps {
  woman: PregnantWoman;
  language: AppLanguage;
  selectedNutrient: MealNutrientFocus | "all";
  onChangeNutrientFilter: (nutrient: MealNutrientFocus | "all") => void;
  onOpenPreferences: () => void;
}

const MEAL_TYPE_OPTIONS: Array<{
  id: MealSlot | "all";
  emoji: string;
  label: Record<AppLanguage, string>;
}> = [
  { id: "all", emoji: "🍽️", label: { en: "All Meals", hi: "सभी भोजन", kn: "ಎಲ್ಲಾ ಊಟ" } },
  { id: "breakfast", emoji: "🌅", label: { en: "Breakfast", hi: "नाश्ता", kn: "ಬೆಳಗಿನ ತಿಂಡಿ" } },
  { id: "lunch", emoji: "☀️", label: { en: "Lunch", hi: "दोपहर", kn: "ಮಧ್ಯಾಹ್ನ" } },
  { id: "snack", emoji: "🍵", label: { en: "Snack", hi: "शाम का नाश्ता", kn: "ತಿಂಡಿ" } },
  { id: "dinner", emoji: "🌙", label: { en: "Dinner", hi: "रात का खाना", kn: "ರಾತ್ರಿ ಊಟ" } },
];

const TRIMESTER_OPTIONS: Array<{
  id: 1 | 2 | 3 | "postpartum" | "all";
  label: Record<AppLanguage, string>;
}> = [
  { id: "all", label: { en: "All Stages", hi: "सभी चरण", kn: "ಎಲ್ಲಾ ಹಂತಗಳು" } },
  { id: 1, label: { en: "Trimester 1", hi: "तिमाही 1", kn: "1ನೇ ತ್ರೈಮಾಸಿಕ" } },
  { id: 2, label: { en: "Trimester 2", hi: "तिमाही 2", kn: "2ನೇ ತ್ರೈಮಾಸಿಕ" } },
  { id: 3, label: { en: "Trimester 3", hi: "तिमाही 3", kn: "3ನೇ ತ್ರೈಮಾಸಿಕ" } },
  { id: "postpartum", label: { en: "Postpartum", hi: "प्रसव के बाद", kn: "ಹೆರಿಗೆಯ ನಂತರ" } },
];

export function RecipeLibraryView({
  woman,
  language,
  selectedNutrient,
  onChangeNutrientFilter,
  onOpenPreferences,
}: RecipeLibraryViewProps) {
  const [trimesterFilter, setTrimesterFilter] = useState<
    1 | 2 | 3 | "postpartum" | "all"
  >(woman.trimester);
  const [mealFilter, setMealFilter] = useState<MealSlot | "all">("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const safeRecipes = useMemo(
    () =>
      filterRecipesForWoman(
        SAMPLE_RECIPES,
        woman.allergies || [],
        woman.dietaryRestrictions || []
      ),
    [woman.allergies, woman.dietaryRestrictions]
  );

  const filteredRecipes = useMemo(() => {
    return safeRecipes.filter((recipe) => {
      if (
        trimesterFilter !== "all" &&
        !recipe.trimesters.includes(trimesterFilter)
      ) {
        return false;
      }
      if (mealFilter !== "all" && !recipe.mealTypes.includes(mealFilter)) {
        return false;
      }
      if (
        selectedNutrient !== "all" &&
        !recipe.nutrients.includes(selectedNutrient)
      ) {
        return false;
      }
      return true;
    });
  }, [safeRecipes, trimesterFilter, mealFilter, selectedNutrient]);

  const headerTitle =
    language === "hi"
      ? "स्वस्थ व्यंजन पुस्तकालय"
      : language === "kn"
        ? "ಆರೋಗ್ಯಕರ ಅಡುಗೆ ಪುಸ್ತಕ"
        : "Healthy Recipe Library";

  const hiddenCount = SAMPLE_RECIPES.length - safeRecipes.length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="mhc-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-[var(--mhc-ink)]">
              {headerTitle}
            </h2>
            <p className="text-sm text-[var(--mhc-ink-secondary)] mt-1">
              {language === "hi"
                ? "आसान घर के बने व्यंजन। बनाने का तरीका देखने के लिए किसी भी कार्ड पर टैप करें।"
                : language === "kn"
                  ? "ಸರಳವಾದ ಮನೆಯ ಅಡುಗೆಗಳು. ಮಾಡುವ ವಿಧಾನ ನೋಡಲು ಕಾರ್ಡ್ ಒತ್ತಿ."
                  : "Simple home-cooked regional recipes. Tap any card to see easy step-by-step icons."}
            </p>
          </div>
          <SpeakButton
            text={`${headerTitle}. Showing ${filteredRecipes.length} safe recipes for you.`}
            language={language}
          />
        </div>

        {/* Saved Dietary Safety Bar */}
        <div className="p-3.5 rounded-2xl bg-[#F7F3EE] border border-[#E6DFD5] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-medium text-[var(--mhc-ink)]">
            <ShieldCheck className="w-5 h-5 text-[#1F7A6C] shrink-0" />
            <span>
              {hiddenCount > 0
                ? language === "hi"
                  ? `आपकी पसंद से ${hiddenCount} व्यंजन छुपाए गए हैं (${safeRecipes.length} सुरक्षित)`
                  : language === "kn"
                    ? `ನಿಮ್ಮ ಆಯ್ಕೆಯಂತೆ ${hiddenCount} ಅಡುಗೆಗಳನ್ನು ಮರೆಮಾಡಲಾಗಿದೆ (${safeRecipes.length} ಸುರಕ್ಷಿತ)`
                    : `${hiddenCount} recipe${hiddenCount === 1 ? "" : "s"} auto-hidden from your allergies/diet (${safeRecipes.length} safe)`
                : language === "hi"
                  ? "सभी 18 सुरक्षित व्यंजन दिखाए जा रहे हैं"
                  : language === "kn"
                    ? "ಎಲ್ಲಾ 18 ಸುರಕ್ಷಿತ ಅಡುಗೆಗಳು ಕಾಣುತ್ತಿವೆ"
                    : "Showing all 18 pregnancy-safe recipes"}
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenPreferences}
            className="min-h-[44px] px-3 py-1.5 rounded-xl bg-white border border-[#D8D1C7] text-xs font-bold text-[#1F7A6C] cursor-pointer"
          >
            {language === "hi"
              ? "एलर्जी / आहार बदलें"
              : language === "kn"
                ? "ಅಲರ್ಜಿ / ಆಹಾರ ಆಯ್ಕೆ"
                : "Filter by Diet / Allergy"}
          </button>
        </div>

        {/* Filter Controls */}
        <div className="space-y-3 pt-1">
          {/* Trimester filter */}
          <div className="flex flex-wrap gap-2">
            {TRIMESTER_OPTIONS.map((opt) => {
              const active = trimesterFilter === opt.id;
              return (
                <button
                  key={String(opt.id)}
                  type="button"
                  onClick={() => setTrimesterFilter(opt.id)}
                  className={`min-h-[44px] px-3.5 py-2 rounded-xl text-sm font-semibold border transition-colors cursor-pointer ${
                    active
                      ? "bg-[#1F7A6C] text-white border-[#1F7A6C]"
                      : "bg-[#F7F3EE] text-[var(--mhc-ink)] border-[#E6DFD5] hover:border-[#1F7A6C]"
                  }`}
                >
                  {opt.label[language]}
                </button>
              );
            })}
          </div>

          {/* Nutrient filter */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onChangeNutrientFilter("all")}
              className={`min-h-[44px] px-3.5 py-2 rounded-xl text-sm font-semibold border transition-colors cursor-pointer ${
                selectedNutrient === "all"
                  ? "bg-[#1F7A6C] text-white border-[#1F7A6C]"
                  : "bg-white text-[var(--mhc-ink)] border-[var(--mhc-border)] hover:border-[#1F7A6C]"
              }`}
            >
              {language === "hi" ? "सभी पोषक तत्व" : language === "kn" ? "ಎಲ್ಲಾ ಪೋಷಕಾಂಶ" : "All Nutrients"}
            </button>
            {(Object.keys(NUTRIENT_BADGE_META) as MealNutrientFocus[]).map(
              (nKey) => {
                const meta = NUTRIENT_BADGE_META[nKey];
                const active = selectedNutrient === nKey;
                return (
                  <button
                    key={nKey}
                    type="button"
                    onClick={() => onChangeNutrientFilter(nKey)}
                    className={`min-h-[44px] px-3.5 py-2 rounded-xl text-sm font-semibold border inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                      active
                        ? "bg-[#1F7A6C] text-white border-[#1F7A6C]"
                        : "bg-white text-[var(--mhc-ink)] border-[var(--mhc-border)] hover:border-[#1F7A6C]"
                    }`}
                  >
                    <span aria-hidden="true">{meta.emoji}</span>
                    <span>{meta.label[language]}</span>
                  </button>
                );
              }
            )}
          </div>

          {/* Meal type filter */}
          <div className="flex flex-wrap gap-2">
            {MEAL_TYPE_OPTIONS.map((opt) => {
              const active = mealFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setMealFilter(opt.id)}
                  className={`min-h-[44px] px-3.5 py-2 rounded-xl text-sm font-semibold border inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    active
                      ? "bg-[#1F7A6C] text-white border-[#1F7A6C]"
                      : "bg-white text-[var(--mhc-ink)] border-[var(--mhc-border)] hover:border-[#1F7A6C]"
                  }`}
                >
                  <span aria-hidden="true">{opt.emoji}</span>
                  <span>{opt.label[language]}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Recipe Grid */}
      {filteredRecipes.length === 0 ? (
        <section className="mhc-card p-8 text-center space-y-3">
          <div className="text-4xl" aria-hidden="true">
            🍲
          </div>
          <h3 className="text-lg font-bold text-[var(--mhc-ink)]">
            {language === "hi"
              ? "इस फिल्टर में कोई व्यंजन नहीं मिला"
              : language === "kn"
                ? "ಈ ಆಯ್ಕೆಗೆ ಯಾವುದೇ ಅಡುಗೆ ಸಿಗಲಿಲ್ಲ"
                : "No recipes match this combination"}
          </h3>
          <button
            type="button"
            onClick={() => {
              setTrimesterFilter("all");
              setMealFilter("all");
              onChangeNutrientFilter("all");
            }}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1F7A6C] text-white font-semibold text-sm cursor-pointer"
          >
            {language === "hi"
              ? "सभी फ़िल्टर हटाएँ"
              : language === "kn"
                ? "ಎಲ್ಲಾ ಫಿಲ್ಟರ್ ತೆರವುಗೊಳಿಸಿ"
                : "Reset Filters"}
          </button>
        </section>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredRecipes.map((recipe) => {
            const isOpen = expandedId === recipe.id;
            const stepsSpeech = `${recipe.name}. ${recipe.benefit}. ${recipe.steps
              .map((s, idx) => `Step ${idx + 1}: ${s.text}`)
              .join(" ")}`;

            return (
              <article
                key={recipe.id}
                className="p-5 rounded-2xl bg-[#F7F3EE] border border-[#E6DFD5] flex flex-col justify-between gap-3"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <span className="text-4xl leading-none shrink-0" aria-hidden="true">
                        {recipe.emoji}
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-lg font-bold text-[var(--mhc-ink)] leading-snug">
                          {recipe.name}
                        </h3>
                        <p className="text-xs font-semibold text-[#1F7A6C] mt-1 inline-flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 shrink-0" />
                          <span>{recipe.prepMinutes} min</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {recipe.nutrients
                              .map((n) => NUTRIENT_BADGE_META[n].label[language])
                              .join(" · ")}
                          </span>
                        </p>
                      </div>
                    </div>
                  </div>

                  <p className="text-sm text-[var(--mhc-ink-secondary)]">
                    {recipe.benefit}
                  </p>
                </div>

                <div>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() =>
                      setExpandedId((prev) =>
                        prev === recipe.id ? null : recipe.id
                      )
                    }
                    className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-white hover:bg-[#FAF9F6] border border-[#DED6CA] flex items-center justify-between text-sm font-bold text-[#1F7A6C] cursor-pointer"
                  >
                    <span>
                      {isOpen
                        ? language === "hi"
                          ? "तरीका छुपाएं"
                          : language === "kn"
                            ? "ವಿಧಾನ ಮುಚ್ಚಿ"
                            : "Hide Steps"
                        : language === "hi"
                          ? "बनाने का तरीका देखें"
                          : language === "kn"
                            ? "ಮಾಡುವ ವಿಧಾನ ನೋಡಿ"
                            : "See Simple Steps"}
                    </span>
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 shrink-0" />
                    )}
                  </button>

                  {isOpen && (
                    <div className="mt-3 p-4 rounded-xl bg-white border border-[#E6DFD5] space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold uppercase tracking-wide text-[var(--mhc-ink-secondary)]">
                          {language === "hi"
                            ? "आसान विधि"
                            : language === "kn"
                              ? "ಸರಳ ಹಂತಗಳು"
                              : "Step-by-Step"}
                        </span>
                        <SpeakButton text={stepsSpeech} language={language} compact />
                      </div>
                      <ol className="space-y-2.5">
                        {recipe.steps.map((step, idx) => (
                          <li
                            key={idx}
                            className="flex items-start gap-2.5 text-sm text-[var(--mhc-ink)]"
                          >
                            <span className="text-xl leading-none shrink-0" aria-hidden="true">
                              {step.emoji}
                            </span>
                            <span>{step.text}</span>
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
