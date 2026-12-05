import { Check, Minus, Plus } from "lucide-react";
import type { AppLanguage, NutritionLog, OilLevel } from "../types/maternal";
import { SpeakButton } from "./SpeakButton";

interface NutritionLogSectionProps {
  log: NutritionLog;
  language: AppLanguage;
  onChange: (updated: NutritionLog) => void;
  sectionNumberPrefix?: string;
  hideHeader?: boolean;
}

type CounterFoodKey =
  | "fruits"
  | "greens"
  | "protein"
  | "grains"
  | "dairy"
  | "nuts"
  | "junkFood";

const FOOD_CARDS: Array<{
  key: CounterFoodKey;
  emoji: string;
  label: Record<AppLanguage, string>;
  isAmber?: boolean;
}> = [
  {
    key: "fruits",
    emoji: "🍊",
    label: { en: "Fruits", hi: "फल", kn: "ಹಣ್ಣುಗಳು" },
  },
  {
    key: "greens",
    emoji: "🥬",
    label: { en: "Greens / Vegetables", hi: "हरी सब्ज़ी", kn: "ಸೊಪ್ಪು / ತರಕಾರಿ" },
  },
  {
    key: "protein",
    emoji: "🥚",
    label: { en: "Dal / Eggs / Protein", hi: "दाल / अंडा / प्रोटीन", kn: "ಬೇಳೆ / ಮೊಟ್ಟೆ" },
  },
  {
    key: "grains",
    emoji: "🍚",
    label: { en: "Roti / Rice", hi: "रोटी / चावल", kn: "ರೊಟ್ಟಿ / ಅನ್ನ" },
  },
  {
    key: "dairy",
    emoji: "🥛",
    label: { en: "Milk / Dairy", hi: "दूध / दही", kn: "ಹಾಲು / ಮೊಸರು" },
  },
  {
    key: "nuts",
    emoji: "🥜",
    label: { en: "Nuts / Seeds", hi: "मेवे / बीज", kn: "ಬೀಜಗಳು" },
  },
  {
    key: "junkFood",
    emoji: "🍬",
    label: { en: "Sugary / Fried food", hi: "मिठाई / तला खाना", kn: "ಸಿಹಿ / ಕರಿದ ತಿಂಡಿ" },
    isAmber: true,
  },
];

const OIL_OPTIONS: Array<{
  value: OilLevel;
  label: Record<AppLanguage, string>;
}> = [
  { value: "low", label: { en: "Low", hi: "कम", kn: "ಕಡಿಮೆ" } },
  { value: "medium", label: { en: "Med", hi: "मध्यम", kn: "ಮಧ್ಯಮ" } },
  { value: "high", label: { en: "High", hi: "ज़्यादा", kn: "ಹೆಚ್ಚು" } },
];

export function generateNutritionSummary(
  log: NutritionLog,
  language: AppLanguage
): string {
  const totalHealthy =
    log.fruits + log.greens + log.protein + log.grains + log.dairy + log.nuts;

  if (
    totalHealthy === 0 &&
    log.junkFood === 0 &&
    log.waterGlasses === 0 &&
    !log.ironTaken &&
    !log.calciumTaken
  ) {
    return {
      en: "Tap any food or water glass you had today — every small bite counts!",
      hi: "आज आपने जो भी खाया या पिया हो, उस पर टैप करें — हर छोटा कदम मायने रखता है!",
      kn: "ಇಂದು ನೀವು ತಿಂದ ಆಹಾರ ಅಥವಾ ಕುಡಿದ ನೀರನ್ನು ಟ್ಯಾಪ್ ಮಾಡಿ — ಪ್ರತಿ ಸಣ್ಣ ಹೆಜ್ಜೆಯೂ ಮುಖ್ಯ!",
    }[language];
  }

  if (log.greens === 0) {
    return {
      en: "Good start today! Try adding one serving of greens tomorrow.",
      hi: "अच्छी शुरुआत! कल थोड़ा-सा पालक या हरी सब्ज़ी भी जोड़ें।",
      kn: "ಒಳ್ಳೆಯ ಆರಂಭ! ನಾಳೆ ಸ್ವಲ್ಪ ಹಸಿರು ಸೊಪ್ಪು ಸೇರಿಸಲು ಪ್ರಯತ್ನಿಸಿ.",
    }[language];
  }

  if (log.waterGlasses < 5) {
    return {
      en: "Good variety today! Keep a bottle nearby and take a few more sips of water.",
      hi: "आज अच्छा खाया! पास में पानी रखें और थोड़े और घूँट पिएं।",
      kn: "ಇಂದು ಉತ್ತಮ ಆಹಾರ! ಹತ್ತಿರದಲ್ಲಿ ನೀರು ಇಟ್ಟುಕೊಂಡು ಇನ್ನೂ ಸ್ವಲ್ಪ ಕುಡಿಯಿರಿ.",
    }[language];
  }

  if (log.junkFood >= 3) {
    return {
      en: "Good variety today! Pair sweet or fried treats with fresh fruit and water.",
      hi: "अच्छा खाया! मीठे या तले खाने के साथ ताज़ा फल और पानी भी लें।",
      kn: "ಒಳ್ಳೆಯ ವೈವಿಧ್ಯ! ಸಿಹಿ ಅಥವಾ ಕರಿದ ತಿಂಡಿಯ ಜೊತೆಗೆ ತಾಜಾ ಹಣ್ಣು ಮತ್ತು ನೀರು ಸೇವಿಸಿ.",
    }[language];
  }

  if (!log.ironTaken || !log.calciumTaken) {
    return {
      en: "Good variety today! Remember your iron and calcium tablets after your meal.",
      hi: "आज अच्छा पोषण लिया! खाने के बाद अपनी आयरन और कैल्शियम की गोली भी लें।",
      kn: "ಇಂದು ಉತ್ತಮ ಪೋಷಣೆ! ಊಟದ ನಂತರ ನಿಮ್ಮ ಕಬ್ಬಿಣ ಮತ್ತು ಕ್ಯಾಲ್ಸಿಯಂ ಮಾತ್ರೆಗಳನ್ನು ಮರೆಯಬೇಡಿ.",
    }[language];
  }

  if (log.fruits >= 1 && log.greens >= 1 && log.protein >= 1 && log.dairy >= 1) {
    return {
      en: "Wonderful balance today! You nourished yourself and baby really well.",
      hi: "आज बहुत सुंदर संतुलन रहा! आपने अपना और शिशु का बहुत अच्छा ख्याल रखा।",
      kn: "ಇಂದು ಅದ್ಭುತ ಸಮತೋಲನ! ನೀವು ನಿಮ್ಮ ಮತ್ತು ಮಗುವಿನ ಆರೈಕೆಯನ್ನು ಚೆನ್ನಾಗಿ ಮಾಡಿದ್ದೀರಿ.",
    }[language];
  }

  return {
    en: "Good variety today! Try adding one more serving of fruits or dairy tomorrow.",
    hi: "आज अच्छा विविधता वाला खाना रहा! कल एक कटोरी फल या दूध भी जोड़ें।",
    kn: "ಇಂದು ಒಳ್ಳೆಯ ವೈವಿಧ್ಯ! ನಾಳೆ ಇನ್ನೊಂದು ಹಣ್ಣು ಅಥವಾ ಹಾಲು ಸೇರಿಸಲು ಪ್ರಯತ್ನಿಸಿ.",
  }[language];
}

export function NutritionLogSection({
  log,
  language,
  onChange,
  sectionNumberPrefix = "",
  hideHeader = false,
}: NutritionLogSectionProps) {
  const adjustCount = (key: CounterFoodKey, delta: number) => {
    const nextValue = Math.max(0, log[key] + delta);
    onChange({
      ...log,
      [key]: nextValue,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleWaterTap = (glassIndex: number) => {
    const target = glassIndex + 1;
    const nextGlasses = log.waterGlasses === target ? glassIndex : target;
    onChange({
      ...log,
      waterGlasses: nextGlasses,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleOilSelect = (oilLevel: OilLevel) => {
    onChange({
      ...log,
      oilLevel,
      updatedAt: new Date().toISOString(),
    });
  };

  const summaryText = generateNutritionSummary(log, language);
  const questionTitle = `${sectionNumberPrefix}${
    language === "hi"
      ? "आज आपने क्या खाया और पिया?"
      : language === "kn"
        ? "ಇಂದು ನೀವು ಏನು ತಿಂದಿರಿ ಮತ್ತು ಕುಡಿದಿರಿ?"
        : "What did you eat & drink today?"
  }`;

  return (
    <div className="space-y-5">
      {!hideHeader && (
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-[var(--mhc-ink)]">{questionTitle}</h2>
          <SpeakButton
            text={
              language === "hi"
                ? "आज आपने जो भी खाया और पिया, हर कार्ड पर प्लस या माइनस दबाएं और पानी के गिलास टैप करें।"
                : language === "kn"
                  ? "ಇಂದು ನೀವು ತಿಂದ ಆಹಾರದ ಮೇಲೆ ಪ್ಲಸ್ ಅಥವಾ ಮೈನಸ್ ಒತ್ತಿ ಮತ್ತು ನೀರಿನ ಲೋಟಗಳನ್ನು ಟ್ಯಾಪ್ ಮಾಡಿ."
                  : "What did you eat and drink today? Tap plus or minus on each food card, and tap the water glasses and tablets."
            }
            language={language}
            compact
          />
        </div>
      )}

      {/* 8 Food Category Cards (7 count steppers + 1 Oil/Ghee Low/Med/High card) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {FOOD_CARDS.map((card) => {
          const count = log[card.key];
          const amberHighlight = card.isAmber && count >= 2;
          const amberTone = Boolean(card.isAmber);

          return (
            <div
              key={card.key}
              className={`p-4 rounded-2xl border flex flex-col justify-between gap-4 transition-colors ${
                amberHighlight
                  ? "bg-[#FEF3C7] border-[#F59E0B]"
                  : "bg-[#F7F3EE] border-[#E6DFD5]"
              }`}
            >
              <div className="flex items-start gap-3">
                <span className="text-3xl leading-none shrink-0 mt-0.5" aria-hidden="true">
                  {card.emoji}
                </span>
                <div className="min-w-0">
                  <div className="font-semibold text-base text-[var(--mhc-ink)] leading-snug">
                    {card.label[language]}
                  </div>
                  <div className="text-xs text-[var(--mhc-ink-secondary)] mt-0.5 tabular-nums">
                    {amberHighlight
                      ? language === "hi"
                        ? `${count} बार · कभी-कभी ठीक है`
                        : language === "kn"
                          ? `${count} ಬಾರಿ · ಮಿತವಾಗಿರಲಿ`
                          : `${count} servings · enjoy lightly`
                      : `${count} ${
                          language === "hi"
                            ? "बार"
                            : language === "kn"
                              ? "ಬಾರಿ"
                              : count === 1
                                ? "serving"
                                : "servings"
                        }`}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  aria-label={`Decrease ${card.label.en}`}
                  onClick={() => adjustCount(card.key, -1)}
                  className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-xl border border-[#DDD5C8] bg-white flex items-center justify-center text-[var(--mhc-ink)] hover:bg-[#FAF7F3] active:scale-95 transition cursor-pointer"
                >
                  <Minus className="w-5 h-5" />
                </button>

                <span
                  className={`text-2xl font-bold tabular-nums ${
                    amberTone ? "text-[#B45309]" : "text-[#1F7A6C]"
                  }`}
                >
                  {count}
                </span>

                <button
                  type="button"
                  aria-label={`Increase ${card.label.en}`}
                  onClick={() => adjustCount(card.key, 1)}
                  className={`min-w-[44px] min-h-[44px] w-11 h-11 rounded-xl text-white flex items-center justify-center active:scale-95 transition cursor-pointer ${
                    amberTone
                      ? "bg-[#D97706] hover:bg-[#B45309]"
                      : "bg-[#1F7A6C] hover:bg-[#176357]"
                  }`}
                >
                  <Plus className="w-5 h-5" />
                </button>
              </div>
            </div>
          );
        })}

        {/* 8. Oil / Ghee — Low / Medium / High tap selector */}
        <div className="p-4 rounded-2xl border bg-[#F7F3EE] border-[#E6DFD5] flex flex-col justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="text-3xl leading-none shrink-0 mt-0.5" aria-hidden="true">
              🧂
            </span>
            <div className="min-w-0">
              <div className="font-semibold text-base text-[var(--mhc-ink)] leading-snug">
                {language === "hi"
                  ? "तेल / घी"
                  : language === "kn"
                    ? "ಎಣ್ಣೆ / ತುಪ್ಪ"
                    : "Oil / Ghee"}
              </div>
              <div className="text-xs text-[var(--mhc-ink-secondary)] mt-0.5">
                {language === "hi"
                  ? "खाने में इस्तेमाल"
                  : language === "kn"
                    ? "ಅಡುಗೆಯ ಪ್ರಮಾಣ"
                    : "Cooking fat level"}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Oil or ghee level">
            {OIL_OPTIONS.map((opt) => {
              const active = log.oilLevel === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleOilSelect(opt.value)}
                  className={`min-h-[44px] px-2 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? "bg-[#1F7A6C] text-white"
                      : "bg-white border border-[#DDD5C8] text-[var(--mhc-ink)] hover:border-[#1F7A6C]"
                  }`}
                >
                  {opt.label[language]}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Row: Water Tracker + Iron & Calcium Checkboxes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        {/* Water Tracker */}
        <div className="lg:col-span-6 p-4 rounded-2xl bg-[#F7F3EE] border border-[#E6DFD5] flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-base text-[var(--mhc-ink)]">
              💧{" "}
              {language === "hi"
                ? "पानी के गिलास टैप करें"
                : language === "kn"
                  ? "ನೀರಿನ ಲೋಟಗಳನ್ನು ಟ್ಯಾಪ್ ಮಾಡಿ"
                  : "Tap each glass of water"}
            </span>
            <span className="font-bold text-lg text-[#1F7A6C] tabular-nums">
              {log.waterGlasses} / 8
            </span>
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
            {Array.from({ length: 8 }).map((_, idx) => {
              const filled = idx < log.waterGlasses;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleWaterTap(idx)}
                  aria-label={`Water glass ${idx + 1}`}
                  aria-pressed={filled}
                  className={`min-h-[52px] min-w-[44px] rounded-xl border flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                    filled
                      ? "bg-[#D9F3EE] border-[#1F7A6C] text-[#1F7A6C]"
                      : "bg-white border-[#DDD5C8] text-[#7A8480] hover:border-[#1F7A6C]/60"
                  }`}
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="w-5 h-5 shrink-0"
                    fill={filled ? "#1F7A6C" : "none"}
                    stroke={filled ? "#1F7A6C" : "#9CA3AF"}
                    strokeWidth="2"
                    aria-hidden="true"
                  >
                    <path d="M5 4h14l-1.5 15a2 2 0 0 1-2 1.8h-7a2 2 0 0 1-2-1.8L5 4z" />
                  </svg>
                  <span className="text-xs font-bold tabular-nums">{idx + 1}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Iron / Vitamin Tablet Checkbox */}
        <button
          type="button"
          onClick={() =>
            onChange({
              ...log,
              ironTaken: !log.ironTaken,
              updatedAt: new Date().toISOString(),
            })
          }
          aria-pressed={log.ironTaken}
          className={`lg:col-span-3 p-4 rounded-2xl border flex items-center justify-between gap-3 text-left transition-colors min-h-[84px] cursor-pointer ${
            log.ironTaken
              ? "bg-[#E6F6F2] border-[#1F7A6C]"
              : "bg-[#F7F3EE] border-[#E6DFD5]"
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-3xl leading-none shrink-0" aria-hidden="true">
              💊
            </span>
            <div className="min-w-0">
              <div className="font-semibold text-base text-[var(--mhc-ink)] leading-snug">
                {language === "hi"
                  ? "आयरन / विटामिन"
                  : language === "kn"
                    ? "ಕಬ್ಬಿಣ / ವಿಟಮಿನ್"
                    : "Iron / Vitamin tablet"}
              </div>
              <div className="text-xs text-[var(--mhc-ink-secondary)] mt-0.5">
                {log.ironTaken
                  ? language === "hi"
                    ? "आज ले ली"
                    : language === "kn"
                      ? "ತೆಗೆದುಕೊಂಡಿದ್ದೇನೆ"
                      : "Taken today"
                  : language === "hi"
                    ? "लेने पर टैप करें"
                    : language === "kn"
                      ? "ತೆಗೆದುಕೊಂಡಾಗ ಟ್ಯಾಪ್ ಮಾಡಿ"
                      : "Tap when taken"}
              </div>
            </div>
          </div>
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
              log.ironTaken
                ? "bg-[#1F7A6C] text-white"
                : "bg-white border border-[#D4CCC0]"
            }`}
          >
            {log.ironTaken && <Check className="w-6 h-6" />}
          </div>
        </button>

        {/* Calcium Tablet Checkbox */}
        <button
          type="button"
          onClick={() =>
            onChange({
              ...log,
              calciumTaken: !log.calciumTaken,
              updatedAt: new Date().toISOString(),
            })
          }
          aria-pressed={log.calciumTaken}
          className={`lg:col-span-3 p-4 rounded-2xl border flex items-center justify-between gap-3 text-left transition-colors min-h-[84px] cursor-pointer ${
            log.calciumTaken
              ? "bg-[#E6F6F2] border-[#1F7A6C]"
              : "bg-[#F7F3EE] border-[#E6DFD5]"
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-3xl leading-none shrink-0" aria-hidden="true">
              🩸
            </span>
            <div className="min-w-0">
              <div className="font-semibold text-base text-[var(--mhc-ink)] leading-snug">
                {language === "hi"
                  ? "कैल्शियम गोली"
                  : language === "kn"
                    ? "ಕ್ಯಾಲ್ಸಿಯಂ ಮಾತ್ರೆ"
                    : "Calcium tablet"}
              </div>
              <div className="text-xs text-[var(--mhc-ink-secondary)] mt-0.5">
                {log.calciumTaken
                  ? language === "hi"
                    ? "आज ले ली"
                    : language === "kn"
                      ? "ತೆಗೆದುಕೊಂಡಿದ್ದೇನೆ"
                      : "Taken today"
                  : language === "hi"
                    ? "लेने पर टैप करें"
                    : language === "kn"
                      ? "ತೆಗೆದುಕೊಂಡಾಗ ಟ್ಯಾಪ್ ಮಾಡಿ"
                      : "Tap when taken"}
              </div>
            </div>
          </div>
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
              log.calciumTaken
                ? "bg-[#1F7A6C] text-white"
                : "bg-white border border-[#D4CCC0]"
            }`}
          >
            {log.calciumTaken && <Check className="w-6 h-6" />}
          </div>
        </button>
      </div>

      {/* Auto-Generated Warm Daily Summary */}
      <div className="p-4 rounded-2xl bg-[#F0FAF7] border border-[#CBECE5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="text-2xl shrink-0" aria-hidden="true">
            🌿
          </span>
          <p className="text-base font-medium text-[var(--mhc-ink)]">{summaryText}</p>
        </div>
        <SpeakButton text={summaryText} language={language} compact />
      </div>
    </div>
  );
}
