import {
  AlertTriangle,
  CheckCircle2,
  Mic,
  MicOff,
  Search,
  ShieldAlert,
  X,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { FOOD_SAFETY_LIST, type FoodSafetyEntry } from "../../data/mealPlanningData";
import type { AppLanguage } from "../../types/maternal";
import { searchFoodSafety } from "../../utils/mealPlanner";
import { SpeakButton } from "../SpeakButton";

interface FoodSafetyCheckerViewProps {
  language: AppLanguage;
}

const QUICK_SEARCH_CHIPS = [
  { label: "Raw papaya", emoji: "🍈" },
  { label: "Coffee", emoji: "☕" },
  { label: "Eggs", emoji: "🥚" },
  { label: "Paneer", emoji: "🧀" },
  { label: "Sprouts", emoji: "🌱" },
  { label: "Coconut water", emoji: "🥥" },
  { label: "Pineapple", emoji: "🍍" },
  { label: "Milk", emoji: "🥛" },
];

type VerdictFilter = "all" | "safe" | "moderation" | "avoid";

export function FoodSafetyCheckerView({ language }: FoodSafetyCheckerViewProps) {
  const [query, setQuery] = useState("");
  const [verdictFilter, setVerdictFilter] = useState<VerdictFilter>("all");
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  const results = useMemo(() => {
    const matched = searchFoodSafety(query, FOOD_SAFETY_LIST);
    if (verdictFilter === "all") return matched;
    return matched.filter((entry) => entry.verdict === verdictFilter);
  }, [query, verdictFilter]);

  const handleVoiceSearch = () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: (ev: {
          results: ArrayLike<ArrayLike<{ transcript: string }>>;
        }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: (ev: {
          results: ArrayLike<ArrayLike<{ transcript: string }>>;
        }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
    };

    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceNote(
        language === "hi"
          ? "इस ब्राउज़र में आवाज़ खोज उपलब्ध नहीं है — ऊपर शब्द लिखें या बटन दबाएं।"
          : language === "kn"
            ? "ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಧ್ವನಿ ಹುಡುಕಾಟ ಲಭ್ಯವಿಲ್ಲ — ಮೇಲಿನ ಬಾಕ್ಸ್‌ನಲ್ಲಿ ಟೈಪ್ ಮಾಡಿ."
            : "Voice typing is not supported in this browser — tap a food button below or type above."
      );
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang =
        language === "hi" ? "hi-IN" : language === "kn" ? "kn-IN" : "en-IN";
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || "";
        if (transcript) {
          setQuery(transcript);
          setVoiceNote(null);
        }
      };
      rec.onerror = () => {
        setListening(false);
      };
      rec.onend = () => {
        setListening(false);
      };
      recognitionRef.current = rec;
      setListening(true);
      setVoiceNote(null);
      rec.start();
    } catch {
      setListening(false);
    }
  };

  const verdictStyle = (verdict: FoodSafetyEntry["verdict"]) => {
    if (verdict === "safe") {
      return {
        cardBg: "bg-[#DCFCE7] border-[#BBF7D0]",
        badgeColor: "text-[#15803D]",
        Icon: CheckCircle2,
        title:
          language === "hi"
            ? "खाना सुरक्षित है"
            : language === "kn"
              ? "ತಿನ್ನಲು ಸುರಕ್ಷಿತ"
              : "Safe to eat",
      };
    }
    if (verdict === "moderation") {
      return {
        cardBg: "bg-[#FEF3C7] border-[#FDE68A]",
        badgeColor: "text-[#B45309]",
        Icon: AlertTriangle,
        title:
          language === "hi"
            ? "कम मात्रा में / अच्छी तरह पकाकर"
            : language === "kn"
              ? "ಸ್ವಲ್ಪ ಪ್ರಮಾಣದಲ್ಲಿ / ಚೆನ್ನಾಗಿ ಬೇಯಿಸಿ"
              : "Eat in moderation / cook well",
      };
    }
    return {
      cardBg: "bg-[#FFE4E6] border-[#FECDD3]",
      badgeColor: "text-[#BE123C]",
      Icon: ShieldAlert,
      title:
        language === "hi"
          ? "गर्भावस्था में बचें"
          : language === "kn"
            ? "ಗರ್ಭಾವಸ್ಥೆಯಲ್ಲಿ ಬೇಡ"
            : "Avoid during pregnancy",
    };
  };

  const headerTitle =
    language === "hi"
      ? "क्या मैं यह खा सकती हूँ?"
      : language === "kn"
        ? "ನಾನು ಇದನ್ನು ತಿನ್ನಬಹುದೇ?"
        : "Can I eat ___?";

  return (
    <div className="space-y-6">
      {/* Search Header */}
      <section className="mhc-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-[var(--mhc-ink)]">
              {headerTitle}
            </h2>
            <p className="text-sm text-[var(--mhc-ink-secondary)] mt-1">
              {language === "hi"
                ? "किसी भी खाने का नाम लिखें या बोलें — बिना इंटरनेट के भी तुरंत जवाब मिलेगा।"
                : language === "kn"
                  ? "ಯಾವುದೇ ಆಹಾರದ ಹೆಸರನ್ನು ಹುಡುಕಿ — ಇಂಟರ್ನೆಟ್ ಇಲ್ಲದೆಯೂ ಉತ್ತರ ಸಿಗುತ್ತದೆ."
                  : "Search or speak any food name for an instant offline pregnancy safety guide."}
            </p>
          </div>
          <SpeakButton
            text={`${headerTitle} Type or tap any common food below to check if it is safe, moderation, or avoid.`}
            language={language}
          />
        </div>

        {/* Search Input + Mic */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-5 h-5 text-[var(--mhc-ink-muted)] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                language === "hi"
                  ? "जैसे: कच्चा पपीता, कॉफी, अंडा, पनीर..."
                  : language === "kn"
                    ? "ಉದಾ: ಕಚ್ಚಾ ಪಪ್ಪಾಯಿ, ಕಾಫಿ, ಮೊಟ್ಟೆ..."
                    : "Type a food, e.g. raw papaya, coffee, eggs, paneer..."
              }
              aria-label="Search food safety"
              className="w-full min-h-[52px] pl-12 pr-11 py-3 rounded-2xl bg-[#F7F3EE] border border-[#DFD7CC] text-base font-medium text-[var(--mhc-ink)] placeholder:text-[var(--mhc-ink-muted)]"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery("")}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center absolute right-1 top-1/2 -translate-y-1/2 text-[var(--mhc-ink-secondary)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleVoiceSearch}
            className={`min-h-[52px] px-5 py-3 rounded-2xl font-semibold text-sm inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors ${
              listening
                ? "bg-[#BE123C] text-white"
                : "bg-[#1F7A6C] hover:bg-[#176357] text-white"
            }`}
          >
            {listening ? (
              <>
                <MicOff className="w-5 h-5 shrink-0" />
                <span>
                  {language === "hi"
                    ? "सुन रहे हैं..."
                    : language === "kn"
                      ? "ಕೇಳಿಸಿಕೊಳ್ಳುತ್ತಿದೆ..."
                      : "Listening..."}
                </span>
              </>
            ) : (
              <>
                <Mic className="w-5 h-5 shrink-0" />
                <span>
                  {language === "hi"
                    ? "बोलकर खोजें"
                    : language === "kn"
                      ? "ಧ್ವನಿ ಹುಡುಕಾಟ"
                      : "Voice Search"}
                </span>
              </>
            )}
          </button>
        </div>

        {voiceNote && (
          <p className="text-xs font-medium text-[#B45309]">{voiceNote}</p>
        )}

        {/* Quick Tap Food Chips */}
        <div className="flex flex-wrap gap-2">
          {QUICK_SEARCH_CHIPS.map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={() => setQuery(chip.label)}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#F7F3EE] hover:bg-[#ECE5DC] border border-[#E6DFD5] text-sm font-semibold text-[var(--mhc-ink)] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span aria-hidden="true">{chip.emoji}</span>
              <span>{chip.label}</span>
            </button>
          ))}
        </div>

        {/* Verdict Filter Tabs */}
        <div className="flex flex-wrap gap-2 pt-1 border-t border-[var(--mhc-border)]">
          {(
            [
              { id: "all", label: language === "hi" ? "सभी (28)" : language === "kn" ? "ಎಲ್ಲಾ (28)" : "All Foods (28)" },
              { id: "safe", label: language === "hi" ? "🟢 सुरक्षित" : language === "kn" ? "🟢 ಸುರಕ್ಷಿತ" : "🟢 Safe" },
              { id: "moderation", label: language === "hi" ? "🟡 सीमित मात्रा" : language === "kn" ? "🟡 ಮಿತವಾಗಿ" : "🟡 Moderation" },
              { id: "avoid", label: language === "hi" ? "🔴 बचें" : language === "kn" ? "🔴 ಬೇಡ" : "🔴 Avoid" },
            ] as Array<{ id: VerdictFilter; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setVerdictFilter(tab.id)}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold border transition-colors cursor-pointer ${
                verdictFilter === tab.id
                  ? "bg-[#1F7A6C] text-white border-[#1F7A6C]"
                  : "bg-white text-[var(--mhc-ink)] border-[var(--mhc-border)] hover:border-[#1F7A6C]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {/* Results List */}
      {results.length === 0 ? (
        <section className="mhc-card p-8 text-center space-y-3">
          <div className="text-4xl" aria-hidden="true">
            🔍
          </div>
          <h3 className="text-lg font-bold text-[var(--mhc-ink)]">
            {language === "hi"
              ? `"${query}" की जानकारी सूची में नहीं मिली`
              : language === "kn"
                ? `"${query}" ಪಟ್ಟಿಯಲ್ಲಿ ಸಿಗಲಿಲ್ಲ`
                : `No exact match found for "${query}"`}
          </h3>
          <p className="text-sm text-[var(--mhc-ink-secondary)] max-w-md mx-auto">
            {language === "hi"
              ? "अगर पक्का न हो तो अपनी आशा दीदी या डॉक्टर से पूछें, और घर पर ताज़ा पका खाना ही चुनें।"
              : language === "kn"
                ? "ಅನುಮಾನವಿದ್ದರೆ ಆಶಾ ಕಾರ್ಯಕರ್ತೆ ಅಥವಾ ವೈದ್ಯರನ್ನು ಕೇಳಿ ಮತ್ತು ತಾಜಾ ಮನೆಯ ಅಡುಗೆಯನ್ನೇ ತಿನ್ನಿ."
                : "When unsure, wash well, cook thoroughly, or ask Meena Didi (your ASHA worker)."}
          </p>
        </section>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {results.map((entry) => {
            const style = verdictStyle(entry.verdict);
            const Icon = style.Icon;
            return (
              <article
                key={entry.id}
                className={`p-5 rounded-2xl border flex flex-col justify-between gap-3 ${style.cardBg}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="text-4xl leading-none shrink-0" aria-hidden="true">
                      {entry.emoji}
                    </span>
                    <div className="min-w-0">
                      <div
                        className={`text-xs font-bold uppercase tracking-wide inline-flex items-center gap-1.5 ${style.badgeColor}`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{style.title}</span>
                      </div>
                      <h3 className="text-lg font-bold text-[var(--mhc-ink)] mt-0.5">
                        {entry.name}
                      </h3>
                      <p className="text-sm text-[var(--mhc-ink)] mt-1 leading-relaxed">
                        {entry.reason}
                      </p>
                    </div>
                  </div>
                  <SpeakButton
                    text={`${entry.name}. ${style.title}. ${entry.reason}`}
                    language={language}
                    compact
                  />
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
