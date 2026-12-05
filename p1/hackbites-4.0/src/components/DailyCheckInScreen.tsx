import { CheckCircle2, PhoneCall } from "lucide-react";
import { useState } from "react";
import { EPDS_SIMPLE_QUESTIONS } from "../data/i18n";
import type {
  AppLanguage,
  EpdsAnswerEntry,
  MoodCheckIn,
  NutritionLog,
  PortalTab,
  PregnantWoman,
  RiskFlag,
} from "../types/maternal";
import { DatePickerBanner, formatReadableDate } from "./MonthCalendarCard";
import { NutritionLogSection } from "./NutritionLogSection";
import { SpeakButton } from "./SpeakButton";

interface DailyCheckInScreenProps {
  patientId: string;
  woman: PregnantWoman;
  selectedDate: string;
  onSelectDate: (isoDate: string) => void;
  moodLogs: MoodCheckIn[];
  nutritionLogs: NutritionLog[];
  language: AppLanguage;
  existingMood?: MoodCheckIn;
  existingNutrition?: NutritionLog;
  onSaveCheckIn: (
    mood: MoodCheckIn,
    nutrition: NutritionLog,
    selfReportedFlag?: RiskFlag
  ) => void;
  onNavigate: (tab: PortalTab) => void;
}

const MOOD_OPTIONS: Array<{
  emoji: MoodCheckIn["moodEmoji"];
  label: Record<AppLanguage, string>;
}> = [
  { emoji: "😊", label: { en: "Happy", hi: "खुश", kn: "ಸಂತೋಷ" } },
  { emoji: "😌", label: { en: "Calm", hi: "शांत", kn: "ಶಾಂತ" } },
  { emoji: "😴", label: { en: "Tired", hi: "थकी हुई", kn: "ಆಯಾಸ" } },
  { emoji: "😟", label: { en: "Worried", hi: "चिंतित", kn: "ಚಿಂತೆ" } },
  { emoji: "😢", label: { en: "Sad", hi: "उदास", kn: "ಬೇಸರ" } },
];

const COMFORT_CHECKS: Array<{
  id: string;
  emoji: string;
  category: RiskFlag["category"];
  label: Record<AppLanguage, string>;
  ashaSummary: string;
  motherNudge: Record<AppLanguage, string>;
}> = [
  {
    id: "headache",
    emoji: "🤕",
    category: "physical_comfort",
    label: { en: "Headache / Dizzy", hi: "सिर दर्द / चक्कर", kn: "ತಲೆನೋವು / ತಲೆಸುತ್ತು" },
    ashaSummary: "Mother tapped self-check: headache or dizziness during daily check-in.",
    motherNudge: {
      en: "Sit down in a cool spot, sip water, and tap 'Talk to my ASHA' so Meena Didi can check your BP.",
      hi: "ठंडी जगह पर बैठें, पानी पिएं और आशा दीदी से बात करें ताकि वे आपका बीपी जाँच सकें।",
      kn: "ತಂಪಾದ ಜಾಗದಲ್ಲಿ ಕುಳಿತು ನೀರು ಕುಡಿಯಿರಿ ಮತ್ತು ಆಶಾ ಅಕ್ಕನೊಂದಿಗೆ ಮಾತನಾಡಿ.",
    },
  },
  {
    id: "swelling",
    emoji: "🦶",
    category: "physical_comfort",
    label: { en: "Swollen feet", hi: "पैरों में सूजन", kn: "ಕಾಲು ಊತ" },
    ashaSummary: "Mother tapped self-check: noticeable foot swelling.",
    motherNudge: {
      en: "Rest with your feet raised on a pillow, and let Meena Didi know at your next check.",
      hi: "पैरों के नीचे तकिया रखकर आराम करें और आशा दीदी को बताएं।",
      kn: "ಕಾಲುಗಳ ಕೆಳಗೆ ದಿಂಬು ಇಟ್ಟು ವಿಶ್ರಾಂತಿ ಪಡೆಯಿರಿ ಮತ್ತು ಆಶಾ ಅವರಿಗೆ ತಿಳಿಸಿ.",
    },
  },
  {
    id: "appetite",
    emoji: "🍽️",
    category: "nutrition",
    label: { en: "Hard to eat", hi: "खाने का मन नहीं", kn: "ತಿನ್ನಲು ಕಷ್ಟ" },
    ashaSummary: "Mother tapped self-check: poor appetite / nausea today.",
    motherNudge: {
      en: "Try small bites of fruit or warm khichdi whenever you feel ready.",
      hi: "जब मन करे तब थोड़ा-थोड़ा फल या हल्की खिचड़ी खाएं।",
      kn: "ಸಾಧ್ಯವಾದಾಗ ಸ್ವಲ್ಪ ಸ್ವಲ್ಪ ಹಣ್ಣು ಅಥವಾ ಗಂಜಿ ಸೇವಿಸಿ.",
    },
  },
];

export function DailyCheckInScreen({
  patientId,
  woman,
  selectedDate,
  onSelectDate,
  moodLogs,
  nutritionLogs,
  language,
  existingMood,
  existingNutrition,
  onSaveCheckIn,
  onNavigate,
}: DailyCheckInScreenProps) {
  const activeDate = selectedDate;

  const [moodEmoji, setMoodEmoji] = useState<MoodCheckIn["moodEmoji"]>(
    existingMood?.moodEmoji || "😊"
  );

  const [answers, setAnswers] = useState<Record<string, { answerIndex: number; score: number }>>(() => {
    const initial: Record<string, { answerIndex: number; score: number }> = {};
    if (existingMood) {
      for (const entry of existingMood.ppdScreenAnswers) {
        initial[entry.questionId] = {
          answerIndex: entry.answerIndex,
          score: entry.score,
        };
      }
    }
    return initial;
  });

  const [nutritionDraft, setNutritionDraft] = useState<NutritionLog>(
    existingNutrition || {
      id: `nut_${activeDate}`,
      patientId,
      date: activeDate,
      fruits: 0,
      greens: 0,
      protein: 0,
      grains: 0,
      dairy: 0,
      nuts: 0,
      junkFood: 0,
      oilLevel: "medium",
      waterGlasses: 0,
      ironTaken: false,
      calciumTaken: false,
    }
  );

  const [selectedComfortId, setSelectedComfortId] = useState<string | null>(null);
  const [savedFeedback, setSavedFeedback] = useState<{
    flagged: boolean;
    comfortNudge?: string;
  } | null>(null);

  const handleSelectAnswer = (questionId: string, answerIndex: number, score: number) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: { answerIndex, score },
    }));
  };

  const handleSave = () => {
    const ppdScreenAnswers: EpdsAnswerEntry[] = EPDS_SIMPLE_QUESTIONS.map((q) => {
      const picked = answers[q.id] ?? { answerIndex: 0, score: 0 };
      return {
        questionId: q.id,
        answerIndex: picked.answerIndex,
        score: picked.score,
      };
    });

    const totalEpdsScore = ppdScreenAnswers.reduce((sum, a) => sum + a.score, 0);
    const hasHighSingleItem = ppdScreenAnswers.some((a) => a.score >= 3);
    const moodNeedsCare = moodEmoji === "😢" || moodEmoji === "😟";
    const flaggedForFollowup =
      totalEpdsScore >= 6 || hasHighSingleItem || (moodNeedsCare && totalEpdsScore >= 4);

    const moodRecord: MoodCheckIn = {
      id: existingMood?.id || `mood_${activeDate}`,
      patientId,
      date: activeDate,
      moodEmoji,
      ppdScreenAnswers,
      flaggedForFollowup,
    };

    const nutritionRecord: NutritionLog = {
      ...nutritionDraft,
      id: existingNutrition?.id || nutritionDraft.id,
      patientId,
      date: activeDate,
    };

    let createdFlag: RiskFlag | undefined;
    const comfortItem = COMFORT_CHECKS.find((c) => c.id === selectedComfortId);

    if (comfortItem) {
      createdFlag = {
        id: `flag_${Date.now()}`,
        patientId,
        createdAt: activeDate,
        source: "self_reported",
        severity: comfortItem.id === "headache" ? "moderate" : "low",
        category: comfortItem.category,
        summaryForAsha: comfortItem.ashaSummary,
        gentleNudgeForMother: comfortItem.motherNudge.en,
        gentleNudgeHi: comfortItem.motherNudge.hi,
        gentleNudgeKn: comfortItem.motherNudge.kn,
        resolved: false,
        selfReported: true,
      };
    } else if (flaggedForFollowup) {
      createdFlag = {
        id: `flag_${Date.now()}`,
        patientId,
        createdAt: activeDate,
        source: "mood_checkin",
        severity: totalEpdsScore >= 8 ? "high" : "moderate",
        category: "emotional",
        summaryForAsha: `EPDS 4-item check score ${totalEpdsScore}/12 (${moodEmoji}) on ${activeDate}. Reach out warmly within 24h.`,
        gentleNudgeForMother:
          "Thank you for sharing how you feel. You are not alone — Meena Didi is always happy to talk with you.",
        gentleNudgeHi:
          "अपनी भावनाएँ साझा करने के लिए धन्यवाद। आप अकेली नहीं हैं — मीना दीदी हमेशा आपसे बात करने के लिए साथ हैं।",
        gentleNudgeKn:
          "ನಿಮ್ಮ ಭಾವನೆಗಳನ್ನು ಹಂಚಿಕೊಂಡಿದ್ದಕ್ಕೆ ಧನ್ಯವಾದಗಳು. ನೀವು ಒಬ್ಬಂಟಿಯಲ್ಲ — ಮೀನಾ ಅಕ್ಕ ಸದಾ ನಿಮ್ಮ ಜೊತೆಗಿದ್ದಾರೆ.",
        resolved: false,
        selfReported: true,
      };
    }

    onSaveCheckIn(moodRecord, nutritionRecord, createdFlag);
    setSavedFeedback({
      flagged: flaggedForFollowup || Boolean(comfortItem),
      comfortNudge: comfortItem?.motherNudge[language],
    });
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="mhc-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-[var(--mhc-ink)]">
            {language === "hi"
              ? "आज की आसान जाँच"
              : language === "kn"
                ? "ಇಂದಿನ ಸರಳ ಪರಿಶೀಲನೆ"
                : "Daily Check-In"}
          </h1>
          <p className="text-base text-[var(--mhc-ink-secondary)] mt-1">
            {language === "hi"
              ? "बस चित्र और इमोजी दबाएं — कुछ लिखने की ज़रूरत नहीं।"
              : language === "kn"
                ? "ಚಿತ್ರಗಳನ್ನು ಟ್ಯಾಪ್ ಮಾಡಿ — ಏನನ್ನೂ ಬರೆಯುವ ಅಗತ್ಯವಿಲ್ಲ."
                : "Just tap the icons and emojis below — no typing needed."}
          </p>
        </div>
        <SpeakButton
          text={
            language === "hi"
              ? "आज आप कैसा महसूस कर रही हैं? नीचे दिए गए इमोजी और खाने के चित्र दबाएं।"
              : language === "kn"
                ? "ಇಂದು ನಿಮಗೆ ಹೇಗೆ ಅನ್ನಿಸುತ್ತಿದೆ? ಕೆಳಗಿನ ಚಿತ್ರಗಳನ್ನು ಟ್ಯಾಪ್ ಮಾಡಿ."
                : "How are you feeling today? Tap the emoji that matches your mood and tap what you ate and drank."
          }
          language={language}
        />
      </div>

      {/* Calendar Date Picker */}
      <DatePickerBanner
        woman={woman}
        selectedDate={activeDate}
        onSelectDate={onSelectDate}
        nutritionLogs={nutritionLogs}
        moodLogs={moodLogs}
        language={language}
        disableFuture
        labelPrefix={language === "hi" ? "तारीख" : language === "kn" ? "ದಿನಾಂಕ" : "Check-In Date"}
        title={language === "hi" ? "जाँच कैलेंडर" : language === "kn" ? "ಪರಿಶೀಲನೆ ಕ್ಯಾಲೆಂಡರ್" : "Check-In Calendar"}
      />

      {/* 1. Mood Tap Section */}
      <section className="mhc-card p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-[var(--mhc-ink)]">
            {language === "hi"
              ? "1. आज आपका मन कैसा है?"
              : language === "kn"
                ? "1. ಇಂದು ನಿಮ್ಮ ಮನಸ್ಸು ಹೇಗಿದೆ?"
                : "1. How are you feeling today?"}
          </h2>
          <SpeakButton
            text={
              language === "hi"
                ? "आज आपका मन कैसा है?"
                : language === "kn"
                  ? "ಇಂದು ನಿಮ್ಮ ಮನಸ್ಸು ಹೇಗಿದೆ?"
                  : "How are you feeling today?"
            }
            language={language}
            compact
          />
        </div>

        <div className="grid grid-cols-5 gap-2 sm:gap-3">
          {MOOD_OPTIONS.map((item) => {
            const active = moodEmoji === item.emoji;
            return (
              <button
                key={item.emoji}
                type="button"
                onClick={() => setMoodEmoji(item.emoji)}
                className={`min-h-[92px] p-2 sm:p-3 rounded-2xl border flex flex-col items-center justify-center gap-2 transition-transform active:scale-[0.97] cursor-pointer ${
                  active
                    ? "bg-[var(--mhc-primary-tint)] border-[var(--mhc-primary)] ring-2 ring-[var(--mhc-primary)]"
                    : "bg-[var(--mhc-canvas)] border-[var(--mhc-border)] hover:border-[var(--mhc-border-strong)]"
                }`}
              >
                <span className="text-3xl sm:text-4xl leading-none" aria-hidden="true">
                  {item.emoji}
                </span>
                <span className="text-xs sm:text-sm font-semibold text-[var(--mhc-ink)] text-center">
                  {item.label[language]}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Short EPDS-Style Gentle Wellbeing Check */}
      <section className="mhc-card p-6 space-y-6">
        <div>
          <h2 className="text-xl font-bold text-[var(--mhc-ink)]">
            {language === "hi"
              ? "2. मन और आराम के 4 छोटे सवाल"
              : language === "kn"
                ? "2. ಮನಸ್ಸು ಮತ್ತು ವಿಶ್ರಾಂತಿಯ 4 ಸರಳ ಪ್ರಶ್ನೆಗಳು"
                : "2. Four Gentle Mind & Rest Checks"}
          </h2>
          <p className="text-sm text-[var(--mhc-ink-secondary)] mt-1">
            {language === "hi"
              ? "हर सवाल के नीचे एक चित्र चुनें।"
              : language === "kn"
                ? "ಪ್ರತಿ ಪ್ರಶ್ನೆಯ ಕೆಳಗೆ ಒಂದು ಚಿತ್ರವನ್ನು ಆಯ್ಕೆಮಾಡಿ."
                : "Tap one picture under each question."}
          </p>
        </div>

        <div className="space-y-6">
          {EPDS_SIMPLE_QUESTIONS.map((q, idx) => {
            const selectedIdx = answers[q.id]?.answerIndex;
            return (
              <div
                key={q.id}
                className="pt-5 border-t border-[var(--mhc-border)] first:pt-0 first:border-t-0 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 text-base md:text-lg font-semibold text-[var(--mhc-ink)]">
                    <span className="text-2xl leading-none" aria-hidden="true">
                      {q.emoji}
                    </span>
                    <span>
                      {idx + 1}. {q.question[language]}
                    </span>
                  </div>
                  <SpeakButton text={q.question[language]} language={language} compact />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {q.options.map((opt, optIdx) => {
                    const chosen = selectedIdx === optIdx;
                    return (
                      <button
                        key={optIdx}
                        type="button"
                        onClick={() => handleSelectAnswer(q.id, optIdx, opt.score)}
                        className={`min-h-[68px] p-3 rounded-xl border flex items-center gap-2.5 text-left transition-colors cursor-pointer ${
                          chosen
                            ? "bg-[var(--mhc-primary-tint)] border-[var(--mhc-primary)] text-[var(--mhc-primary)] font-semibold"
                            : "bg-[var(--mhc-canvas)] border-[var(--mhc-border)] text-[var(--mhc-ink)] hover:border-[var(--mhc-border-strong)]"
                        }`}
                      >
                        <span className="text-2xl shrink-0" aria-hidden="true">
                          {opt.emoji}
                        </span>
                        <span className="text-sm leading-tight">{opt.label[language]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. Detailed Icon-based Nutrition & Water Log */}
      <section className="mhc-card p-6">
        <NutritionLogSection
          log={nutritionDraft}
          language={language}
          onChange={setNutritionDraft}
          sectionNumberPrefix="3. "
        />
      </section>

      {/* 4. Optional Gentle Comfort Self-Report */}
      <section className="mhc-card p-6 space-y-4">
        <h2 className="text-xl font-bold text-[var(--mhc-ink)]">
          {language === "hi"
            ? "4. क्या शरीर में कोई तकलीफ़ है? (वैकल्पिक)"
            : language === "kn"
              ? "4. ದೇಹದಲ್ಲಿ ಏನಾದರೂ ಅಸ್ವಸ್ಥತೆ ಇದೆಯೇ? (ಐಚ್ಛಿಕ)"
              : "4. Any discomfort to share with your ASHA? (Optional)"}
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {COMFORT_CHECKS.map((item) => {
            const active = selectedComfortId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() =>
                  setSelectedComfortId((prev) => (prev === item.id ? null : item.id))
                }
                className={`min-h-[64px] p-4 rounded-2xl border flex items-center gap-3 text-left transition-colors cursor-pointer ${
                  active
                    ? "bg-[var(--mhc-warm-bg)] border-[var(--mhc-warm)]"
                    : "bg-[var(--mhc-canvas)] border-[var(--mhc-border)] hover:border-[var(--mhc-border-strong)]"
                }`}
              >
                <span className="text-2xl shrink-0" aria-hidden="true">
                  {item.emoji}
                </span>
                <span className="font-semibold text-base text-[var(--mhc-ink)]">
                  {item.label[language]}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Save CTA & Warm Feedback */}
      <div className="space-y-4">
        <button
          type="button"
          onClick={handleSave}
          className="w-full min-h-[56px] px-6 py-4 rounded-2xl bg-[var(--mhc-primary)] hover:bg-[var(--mhc-primary-hover)] text-white text-lg font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <CheckCircle2 className="w-6 h-6 shrink-0" />
          <span>
            {language === "hi"
              ? `${formatReadableDate(activeDate, language)} की जाँच सहेजें`
              : language === "kn"
                ? `${formatReadableDate(activeDate, language)} ಪರಿಶೀಲನೆ ಉಳಿಸಿ`
                : `Save Check-In for ${formatReadableDate(activeDate, language)}`}
          </span>
        </button>

        {savedFeedback && (
          <div
            role="status"
            className={`p-5 rounded-2xl border space-y-3 ${
              savedFeedback.flagged
                ? "bg-[var(--mhc-warm-bg)] border-[var(--mhc-warm-border)]"
                : "bg-[var(--mhc-good-bg)] border-[var(--mhc-good-border)]"
            }`}
          >
            <div className="font-bold text-lg text-[var(--mhc-ink)]">
              {language === "hi"
                ? `धन्यवाद! ${formatReadableDate(activeDate, language)} की जानकारी सुरक्षित हो गई है।`
                : language === "kn"
                  ? `ಧನ್ಯವಾದಗಳು! ${formatReadableDate(activeDate, language)} ಮಾಹಿತಿ ಉಳಿಸಲಾಗಿದೆ.`
                  : `Thank you! Check-in saved for ${formatReadableDate(activeDate, language)}.`}
            </div>
            {savedFeedback.flagged && (
              <div className="space-y-3">
                <p className="text-base text-[var(--mhc-ink)]">
                  {savedFeedback.comfortNudge ||
                    (language === "hi"
                      ? "आप अकेली नहीं हैं। अपनी आशा दीदी से बात करें — वे आपकी मदद के लिए हैं।"
                      : language === "kn"
                        ? "ನೀವು ಒಬ್ಬಂಟಿಯಲ್ಲ. ನಿಮ್ಮ ಆಶಾ ಅಕ್ಕನೊಂದಿಗೆ ಮಾತನಾಡಿ — ಅವರು ನಿಮಗೆ ಸಹಾಯ ಮಾಡುತ್ತಾರೆ."
                        : "You are not alone. Would you like a friendly chat or home visit from Meena Didi?")}
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate("asha")}
                  className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[var(--mhc-primary)] text-white font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <PhoneCall className="w-5 h-5 shrink-0" />
                  <span>
                    {language === "hi"
                      ? "आशा दीदी से बात करें"
                      : language === "kn"
                        ? "ಆಶಾ ಜೊತೆ ಮಾತನಾಡಿ"
                        : "Talk to my ASHA"}
                  </span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
