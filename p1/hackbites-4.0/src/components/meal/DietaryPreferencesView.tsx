import { CheckCircle2, ShieldCheck } from "lucide-react";
import { ALLERGY_OPTIONS, DIET_OPTIONS } from "../../data/mealPlanningData";
import type {
  AllergyType,
  AppLanguage,
  DietaryPreference,
  PregnantWoman,
} from "../../types/maternal";
import { SpeakButton } from "../SpeakButton";

interface DietaryPreferencesViewProps {
  woman: PregnantWoman;
  language: AppLanguage;
  onUpdatePreferences: (
    allergies: AllergyType[],
    dietaryRestrictions: DietaryPreference[]
  ) => void;
  onDoneNavigateToPlan: () => void;
}

export function DietaryPreferencesView({
  woman,
  language,
  onUpdatePreferences,
  onDoneNavigateToPlan,
}: DietaryPreferencesViewProps) {
  const allergies = woman.allergies || [];
  const diets = woman.dietaryRestrictions || [];

  const toggleAllergy = (id: AllergyType) => {
    const next = allergies.includes(id)
      ? allergies.filter((a) => a !== id)
      : [...allergies, id];
    onUpdatePreferences(next, diets);
  };

  const toggleDiet = (id: DietaryPreference) => {
    const next = diets.includes(id)
      ? diets.filter((d) => d !== id)
      : [...diets, id];
    onUpdatePreferences(allergies, next);
  };

  const headerTitle =
    language === "hi"
      ? "मेरा भोजन और एलर्जी पसंद"
      : language === "kn"
        ? "ನನ್ನ ಆಹಾರ ಮತ್ತು ಅಲರ್ಜಿ ಆಯ್ಕೆಗಳು"
        : "My Food Allergies & Diet";

  return (
    <div className="space-y-6">
      <section className="mhc-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-[var(--mhc-ink)]">
            {headerTitle}
          </h2>
          <p className="text-sm text-[var(--mhc-ink-secondary)] mt-1">
            {language === "hi"
              ? "यहाँ जो भी चुनेंगी, वह आज के भोजन प्लान और व्यंजनों में अपने आप लागू हो जाएगा।"
              : language === "kn"
                ? "ಇಲ್ಲಿ ನೀವು ಆರಿಸುವ ಆಯ್ಕೆಗಳು ಇಂದಿನ ಊಟದ ಯೋಜನೆ ಮತ್ತು ಅಡುಗೆಗಳಲ್ಲಿ ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಬದಲಾಗುತ್ತವೆ."
                : "Tap what you avoid or follow — your daily meal plan and recipe library update automatically."}
          </p>
        </div>
        <SpeakButton
          text={`${headerTitle}. Tap any allergy or diet type to automatically filter your daily meal plan and recipes.`}
          language={language}
        />
      </section>

      {/* Allergies */}
      <section className="mhc-card p-5 sm:p-6 space-y-4">
        <div>
          <h3 className="text-lg font-bold text-[var(--mhc-ink)]">
            {language === "hi"
              ? "खाद्य एलर्जी (जिन्हें भोजन से हटाना है)"
              : language === "kn"
                ? "ಆಹಾರದ ಅಲರ್ಜಿಗಳು (ತಪ್ಪಿಸಬೇಕಾದ ಆಹಾರ)"
                : "Food Allergies (Hide recipes containing these)"}
          </h3>
          <p className="text-sm text-[var(--mhc-ink-secondary)] mt-0.5">
            {language === "hi"
              ? "अगर कोई एलर्जी नहीं है तो खाली छोड़ दें।"
              : language === "kn"
                ? "ಯಾವುದೇ ಅಲರ್ಜಿ ಇಲ್ಲದಿದ್ದರೆ ಖಾಲಿ ಬಿಡಿ."
                : "Leave unselected if you have no allergies."}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
          {ALLERGY_OPTIONS.map((opt) => {
            const active = allergies.includes(opt.id);
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => toggleAllergy(opt.id)}
                className={`min-h-[84px] p-4 rounded-2xl border-2 text-left flex flex-col justify-between gap-2 transition-colors cursor-pointer ${
                  active
                    ? "bg-[#FEF3C7] border-[#D97706] text-[var(--mhc-ink)]"
                    : "bg-[#F7F3EE] border-[#E6DFD5] text-[var(--mhc-ink)] hover:border-[#1F7A6C]"
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <span className="text-3xl leading-none" aria-hidden="true">
                    {opt.emoji}
                  </span>
                  {active && (
                    <CheckCircle2 className="w-5 h-5 text-[#B45309] shrink-0" />
                  )}
                </div>
                <div className="text-sm font-bold leading-snug">
                  {opt.label[language]}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Diet Preferences */}
      <section className="mhc-card p-5 sm:p-6 space-y-4">
        <div>
          <h3 className="text-lg font-bold text-[var(--mhc-ink)]">
            {language === "hi"
              ? "भोजन की पसंद"
              : language === "kn"
                ? "ಆಹಾರ ಪದ್ಧತಿ"
                : "Dietary Style"}
          </h3>
          <p className="text-sm text-[var(--mhc-ink-secondary)] mt-0.5">
            {language === "hi"
              ? "अपनी पसंद के अनुसार एक या अधिक विकल्प चुनें।"
              : language === "kn"
                ? "ನಿಮ್ಮ ಆಹಾರ ಶೈಲಿಗೆ ಸರಿಹೊಂದುವದನ್ನು ಆರಿಸಿ."
                : "Select any dietary preference you follow."}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {DIET_OPTIONS.map((opt) => {
            const active = diets.includes(opt.id);
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => toggleDiet(opt.id)}
                className={`min-h-[84px] p-4 rounded-2xl border-2 text-left flex flex-col justify-between gap-2 transition-colors cursor-pointer ${
                  active
                    ? "bg-[#D9F3EE] border-[#1F7A6C] text-[var(--mhc-ink)]"
                    : "bg-[#F7F3EE] border-[#E6DFD5] text-[var(--mhc-ink)] hover:border-[#1F7A6C]"
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <span className="text-3xl leading-none" aria-hidden="true">
                    {opt.emoji}
                  </span>
                  {active && (
                    <CheckCircle2 className="w-5 h-5 text-[#1F7A6C] shrink-0" />
                  )}
                </div>
                <div className="text-sm font-bold leading-snug">
                  {opt.label[language]}
                </div>
              </button>
            );
          })}
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#1F7A6C]">
            <ShieldCheck className="w-5 h-5 shrink-0" />
            <span>
              {language === "hi"
                ? "तुरंत सहेजा गया · योजना अपडेट हो गई"
                : language === "kn"
                  ? "ತಕ್ಷಣ ಉಳಿಸಲಾಗಿದೆ · ಯೋಜನೆ ನವೀಕರಿಸಲಾಗಿದೆ"
                  : "Saved automatically · Meal plan updated"}
            </span>
          </div>

          <button
            type="button"
            onClick={onDoneNavigateToPlan}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1F7A6C] hover:bg-[#176357] text-white text-sm font-bold cursor-pointer"
          >
            {language === "hi"
              ? "आज का भोजन प्लान देखें"
              : language === "kn"
                ? "ಇಂದಿನ ಊಟದ ಯೋಜನೆ ನೋಡಿ"
                : "View Updated Today's Plan"}
          </button>
        </div>
      </section>
    </div>
  );
}
