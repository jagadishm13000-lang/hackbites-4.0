import {
  ArrowRight,
  Bell,
  BellRing,
  CheckCircle2,
  Clock,
  MapPin,
  Phone,
  Plus,
  RotateCcw,
  User,
} from "lucide-react";
import { useMemo, useState } from "react";
import { SAMPLE_ASHA_WORKERS } from "../data/mockData";
import type {
  AppLanguage,
  AshaWorker,
  PregnancyStage,
  PregnantWoman,
  WaterReminderSettings,
} from "../types/maternal";
import {
  DEFAULT_WATER_REMINDER_TIMES,
  formatTimeLabel,
  getNotificationPermission,
  requestWaterReminderPermission,
  type NotificationPermissionState,
} from "../utils/waterReminders";
import { SpeakButton } from "./SpeakButton";

interface OnboardingScreenProps {
  woman: PregnantWoman;
  ashaDetails: AshaWorker | null;
  language: AppLanguage;
  waterReminders: WaterReminderSettings;
  onSaveProfile: (updated: PregnantWoman) => void;
  onUpdateWaterReminders: (next: WaterReminderSettings) => void;
  onTestWaterReminder: () => void;
  onResetDemo: () => void;
  onCancel: () => void;
}

const STAGE_CHOICES: Array<{
  stage: PregnancyStage;
  trimester: 1 | 2 | 3 | "postpartum";
  emoji: string;
  defaultWeek: number;
  label: Record<AppLanguage, string>;
  sub: Record<AppLanguage, string>;
}> = [
  {
    stage: "trimester_1",
    trimester: 1,
    emoji: "🌱",
    defaultWeek: 8,
    label: { en: "Months 1 – 3", hi: "1 से 3 महीना", kn: "1 – 3 ತಿಂಗಳು" },
    sub: { en: "Early pregnancy", hi: "शुरुआती गर्भावस्था", kn: "ಆರಂಭಿಕ ಗರ್ಭಾವಸ್ಥೆ" },
  },
  {
    stage: "trimester_2",
    trimester: 2,
    emoji: "🌿",
    defaultWeek: 24,
    label: { en: "Months 4 – 6", hi: "4 से 6 महीना", kn: "4 – 6 ತಿಂಗಳು" },
    sub: { en: "Middle months", hi: "मध्य महीने", kn: "ಮಧ್ಯದ ತಿಂಗಳುಗಳು" },
  },
  {
    stage: "trimester_3",
    trimester: 3,
    emoji: "🌸",
    defaultWeek: 34,
    label: { en: "Months 7 – 9", hi: "7 से 9 महीना", kn: "7 – 9 ತಿಂಗಳು" },
    sub: { en: "Getting ready", hi: "डिलीवरी की तैयारी", kn: "ಹೆರಿಗೆಯ ಸಿದ್ಧತೆ" },
  },
  {
    stage: "postpartum",
    trimester: "postpartum",
    emoji: "🤱",
    defaultWeek: 4,
    label: { en: "Baby is here", hi: "शिशु आ गया है", kn: "ಮಗು ಜನಿಸಿದೆ" },
    sub: { en: "After birth care", hi: "प्रसव के बाद", kn: "ಹೆರಿಗೆಯ ನಂತರದ ಆರೈಕೆ" },
  },
];

const COPY = {
  title: {
    en: "Welcome! Let's set up your card",
    hi: "स्वागत है! आइए आपका कार्ड बनाएं",
    kn: "ಸ್ವಾಗತ! ನಿಮ್ಮ ವಿವರಗಳನ್ನು ಸೇರಿಸಿ",
  },
  subtitle: {
    en: "Just 3 quick steps to link you with your village ASHA worker.",
    hi: "अपने गाँव की आशा दीदी से जुड़ने के लिए बस 3 आसान कदम।",
    kn: "ನಿಮ್ಮ ಗ್ರಾಮದ ಆಶಾ ಕಾರ್ಯಕರ್ತೆಯೊಂದಿಗೆ ಸಂಪರ್ಕಿಸಲು 3 ಸರಳ ಹಂತಗಳು.",
  },
  nameLabel: { en: "Your Name", hi: "आपका नाम", kn: "ನಿಮ್ಮ ಹೆಸರು" },
  ageLabel: { en: "Age", hi: "उम्र", kn: "ವಯಸ್ಸು" },
  villageLabel: { en: "Tap your village", hi: "अपना गाँव चुनें", kn: "ನಿಮ್ಮ ಗ್ರಾಮವನ್ನು ಆಯ್ಕೆಮಾಡಿ" },
  stageLabel: { en: "Which stage are you in?", hi: "आप किस चरण में हैं?", kn: "ನೀವು ಈಗ ಯಾವ ಹಂತದಲ್ಲಿದ್ದೀರಿ?" },
  dueDateLabel: { en: "Expected due date (or birth date)", hi: "संभावित तारीख", kn: "ನಿರೀಕ್ಷಿತ ಹೆರಿಗೆ ದಿನಾಂಕ" },
  phoneLabel: { en: "Your Phone Number", hi: "आपका फ़ोन नंबर", kn: "ನಿಮ್ಮ ಫೋನ್ ಸಂಖ್ಯೆ" },
  autoLinked: {
    en: "Auto-linked ASHA Worker for your village",
    hi: "आपके गाँव की आशा दीदी स्वचालित रूप से जुड़ गईं",
    kn: "ನಿಮ್ಮ ಗ್ರಾಮಕ್ಕೆ ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಲಿಂಕ್ ಆದ ಆಶಾ ಕಾರ್ಯಕರ್ತೆ",
  },
  saveCta: {
    en: "Save & Open My Home",
    hi: "सहेजें और होम खोलें",
    kn: "ಉಳಿಸಿ ಮತ್ತು ಮನೆಗೆ ಹೋಗಿ",
  },
  resetDemo: {
    en: "Reset Sample Data",
    hi: "डेमो डेटा रीसेट करें",
    kn: "ಡೆಮೊ ಡೇಟಾ ಮರುಹೊಂದಿಸಿ",
  },
};

export function OnboardingScreen({
  woman,
  ashaDetails,
  language,
  waterReminders,
  onSaveProfile,
  onUpdateWaterReminders,
  onTestWaterReminder,
  onResetDemo,
  onCancel,
}: OnboardingScreenProps) {
  const [name, setName] = useState(woman.name);
  const [age, setAge] = useState(String(woman.age));
  const [village, setVillage] = useState(woman.village);
  const [stage, setStage] = useState<PregnancyStage>(woman.stage);
  const [dueDate, setDueDate] = useState(woman.dueDate);
  const [phone, setPhone] = useState(woman.phone);
  const [permState, setPermState] = useState<NotificationPermissionState>(
    getNotificationPermission
  );
  const [customTime, setCustomTime] = useState("10:30");

  const handleToggleReminders = async () => {
    const nextEnabled = !waterReminders.enabled;
    if (nextEnabled) {
      const perm = await requestWaterReminderPermission();
      setPermState(perm);
      onUpdateWaterReminders({
        ...waterReminders,
        enabled: true,
        times:
          waterReminders.times.length > 0
            ? waterReminders.times
            : DEFAULT_WATER_REMINDER_TIMES,
      });
    } else {
      onUpdateWaterReminders({
        ...waterReminders,
        enabled: false,
      });
    }
  };

  const handleToggleTimeSlot = (slot: string) => {
    const exists = waterReminders.times.includes(slot);
    const nextTimes = exists
      ? waterReminders.times.filter((t) => t !== slot)
      : [...waterReminders.times, slot].sort();
    onUpdateWaterReminders({
      ...waterReminders,
      times: nextTimes,
    });
  };

  const handleAddCustomTime = () => {
    if (!customTime || waterReminders.times.includes(customTime)) return;
    onUpdateWaterReminders({
      ...waterReminders,
      times: [...waterReminders.times, customTime].sort(),
    });
  };

  const allTimeOptions = useMemo(() => {
    const set = new Set([...DEFAULT_WATER_REMINDER_TIMES, ...waterReminders.times]);
    return Array.from(set).sort();
  }, [waterReminders.times]);

  const matchedAsha: AshaWorker = useMemo(() => {
    return (
      SAMPLE_ASHA_WORKERS.find(
        (a) => a.village.toLowerCase() === village.toLowerCase()
      ) || SAMPLE_ASHA_WORKERS[0]
    );
  }, [village]);

  const selectedStageObj =
    STAGE_CHOICES.find((c) => c.stage === stage) || STAGE_CHOICES[1];

  const calculatedWeek = useMemo(() => {
    if (!dueDate) return selectedStageObj.defaultWeek;
    const now = new Date();
    const target = new Date(dueDate);
    const diffDays = Math.round((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    if (stage === "postpartum") {
      const weeksSince = Math.max(1, Math.min(24, Math.round(Math.abs(diffDays) / 7)));
      return weeksSince || 4;
    }
    const weeksLeft = Math.round(diffDays / 7);
    const computed = 40 - weeksLeft;
    if (Number.isNaN(computed) || computed < 1 || computed > 42) {
      return selectedStageObj.defaultWeek;
    }
    return Math.min(40, Math.max(1, computed));
  }, [dueDate, stage, selectedStageObj.defaultWeek]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveProfile({
      ...woman,
      name: name.trim() || woman.name,
      age: Math.max(16, Math.min(50, Number(age) || woman.age)),
      village,
      stage,
      trimester: selectedStageObj.trimester,
      dueDate,
      phone: phone.trim() || woman.phone,
      linkedAshaId: matchedAsha.id,
      pregnancyWeek: calculatedWeek,
    });
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="mhc-card p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-[var(--mhc-ink)]">
            {COPY.title[language]}
          </h1>
          <p className="mt-2 text-base text-[var(--mhc-ink-secondary)]">
            {COPY.subtitle[language]}
          </p>
        </div>
        <SpeakButton
          text={`${COPY.title[language]}. ${COPY.subtitle[language]}`}
          language={language}
        />
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-6">
          {/* Step 1: Name, Age & Village */}
          <section className="mhc-card p-6 space-y-5">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-xl font-semibold text-[var(--mhc-ink)] flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-full bg-[var(--mhc-primary-soft)] text-[var(--mhc-primary)] text-sm font-bold inline-flex items-center justify-center">
                  1
                </span>
                <span>{COPY.nameLabel[language]}</span>
              </h2>
              <SpeakButton text={COPY.nameLabel[language]} language={language} compact />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="sm:col-span-2 block">
                <span className="block text-sm font-medium text-[var(--mhc-ink-secondary)] mb-1.5">
                  {COPY.nameLabel[language]}
                </span>
                <div className="relative">
                  <User className="w-5 h-5 text-[var(--mhc-ink-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Kavita Sharma"
                    className="w-full min-h-[52px] pl-11 pr-4 rounded-xl border border-[var(--mhc-border-strong)] bg-[var(--mhc-canvas)] text-lg font-medium text-[var(--mhc-ink)]"
                  />
                </div>
              </label>

              <label className="block">
                <span className="block text-sm font-medium text-[var(--mhc-ink-secondary)] mb-1.5">
                  {COPY.ageLabel[language]}
                </span>
                <input
                  type="number"
                  min={16}
                  max={50}
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  className="w-full min-h-[52px] px-4 rounded-xl border border-[var(--mhc-border-strong)] bg-[var(--mhc-canvas)] text-lg font-medium tabular-nums text-[var(--mhc-ink)]"
                />
              </label>
            </div>

            <div>
              <span className="block text-sm font-medium text-[var(--mhc-ink-secondary)] mb-2">
                {COPY.villageLabel[language]}
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {SAMPLE_ASHA_WORKERS.map((worker) => {
                  const selected = worker.village === village;
                  return (
                    <button
                      key={worker.id}
                      type="button"
                      onClick={() => setVillage(worker.village)}
                      className={`min-h-[56px] px-4 py-3 rounded-xl border text-left flex items-center gap-3 transition-colors cursor-pointer ${
                        selected
                          ? "bg-[var(--mhc-primary-tint)] border-[var(--mhc-primary)] text-[var(--mhc-primary)]"
                          : "bg-[var(--mhc-canvas)] border-[var(--mhc-border)] text-[var(--mhc-ink)] hover:border-[var(--mhc-border-strong)]"
                      }`}
                    >
                      <MapPin className="w-5 h-5 shrink-0" />
                      <span className="font-semibold text-base whitespace-nowrap truncate">
                        {worker.village}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Step 2: Stage & Due Date */}
          <section className="mhc-card p-6 space-y-5">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-xl font-semibold text-[var(--mhc-ink)] flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-full bg-[var(--mhc-primary-soft)] text-[var(--mhc-primary)] text-sm font-bold inline-flex items-center justify-center">
                  2
                </span>
                <span>{COPY.stageLabel[language]}</span>
              </h2>
              <SpeakButton text={COPY.stageLabel[language]} language={language} compact />
            </div>

            <div className="grid grid-cols-2 gap-3">
              {STAGE_CHOICES.map((choice) => {
                const active = stage === choice.stage;
                return (
                  <button
                    key={choice.stage}
                    type="button"
                    onClick={() => setStage(choice.stage)}
                    className={`min-h-[88px] p-4 rounded-2xl border text-left flex items-start gap-3 transition-colors cursor-pointer ${
                      active
                        ? "bg-[var(--mhc-primary-tint)] border-[var(--mhc-primary)]"
                        : "bg-[var(--mhc-canvas)] border-[var(--mhc-border)] hover:border-[var(--mhc-border-strong)]"
                    }`}
                  >
                    <span className="text-3xl leading-none shrink-0" aria-hidden="true">
                      {choice.emoji}
                    </span>
                    <div className="min-w-0">
                      <div className="font-semibold text-base text-[var(--mhc-ink)]">
                        {choice.label[language]}
                      </div>
                      <div className="text-sm text-[var(--mhc-ink-secondary)] mt-0.5">
                        {choice.sub[language]}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <label className="block">
              <span className="block text-sm font-medium text-[var(--mhc-ink-secondary)] mb-1.5">
                {COPY.dueDateLabel[language]}
              </span>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full sm:w-auto min-h-[52px] px-4 rounded-xl border border-[var(--mhc-border-strong)] bg-[var(--mhc-canvas)] text-lg font-medium tabular-nums text-[var(--mhc-ink)]"
              />
            </label>
          </section>
        </div>

        {/* Step 3: Phone & Auto-linked ASHA */}
        <div className="lg:col-span-5 space-y-6">
          <section className="mhc-card p-6 space-y-5">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-xl font-semibold text-[var(--mhc-ink)] flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-full bg-[var(--mhc-primary-soft)] text-[var(--mhc-primary)] text-sm font-bold inline-flex items-center justify-center">
                  3
                </span>
                <span>{COPY.phoneLabel[language]}</span>
              </h2>
              <SpeakButton text={COPY.phoneLabel[language]} language={language} compact />
            </div>

            <label className="block">
              <span className="block text-sm font-medium text-[var(--mhc-ink-secondary)] mb-1.5">
                {COPY.phoneLabel[language]}
              </span>
              <div className="relative">
                <Phone className="w-5 h-5 text-[var(--mhc-ink-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full min-h-[52px] pl-11 pr-4 rounded-xl border border-[var(--mhc-border-strong)] bg-[var(--mhc-canvas)] text-lg font-medium tabular-nums text-[var(--mhc-ink)]"
                />
              </div>
            </label>

            <div className="pt-4 border-t border-[var(--mhc-border)] space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--mhc-primary)]">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span>
                  {ashaDetails
                    ? COPY.autoLinked[language]
                    : language === "hi"
                      ? "अपनी आशा कार्यकर्ता की जानकारी 'My ASHA' में दर्ज करें"
                      : language === "kn"
                        ? "ನಿಮ್ಮ ಆಶಾ ಕಾರ್ಯಕರ್ತೆಯ ವಿವರಗಳನ್ನು 'My ASHA' ನಲ್ಲಿ ನಮೂದಿಸಿ"
                        : "Enter your ASHA worker's details in the My ASHA tab"}
                </span>
              </div>

              {ashaDetails && (
                <div className="p-4 rounded-2xl bg-[var(--mhc-canvas-subtle)] border border-[var(--mhc-border)] flex items-center gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-[var(--mhc-primary-soft)] text-[var(--mhc-primary)] font-bold text-lg flex items-center justify-center shrink-0">
                    {ashaDetails.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="text-lg font-bold text-[var(--mhc-ink)] truncate">
                      {ashaDetails.name}
                    </div>
                    <div className="text-sm text-[var(--mhc-ink-secondary)]">
                      {ashaDetails.centerName}
                    </div>
                    <div className="text-sm font-medium text-[var(--mhc-primary)] tabular-nums mt-0.5">
                      {ashaDetails.phone}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Water Intake Reminders Settings */}
          <section className="mhc-card p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-2xl bg-[var(--mhc-primary-soft)] text-[var(--mhc-primary)] flex items-center justify-center shrink-0">
                  <Bell className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-[var(--mhc-ink)]">
                    {language === "hi"
                      ? "पानी पीने की याद दिलाएं"
                      : language === "kn"
                        ? "ನೀರು ಕುಡಿಯುವ ನೆನಪು"
                        : "Water Intake Reminders"}
                  </h2>
                  <p className="text-sm text-[var(--mhc-ink-secondary)] mt-0.5">
                    {language === "hi"
                      ? "दिन में तय समय पर पानी पीने का अलर्ट पाएं।"
                      : language === "kn"
                        ? "ದಿನದಲ್ಲಿ ನಿಗದಿತ ಸಮಯದಲ್ಲಿ ನೀರು ಕುಡಿಯಲು ನೆನಪು ಪಡೆಯಿರಿ."
                        : "Get gentle browser alerts at set times to log your water."}
                  </p>
                </div>
              </div>
              <SpeakButton
                text={
                  language === "hi"
                    ? "पानी पीने की याद दिलाने के लिए रिमाइंडर चालू करें और समय चुनें।"
                    : language === "kn"
                      ? "ನೀರು ಕುಡಿಯುವ ನೆನಪು ಪಡೆಯಲು ಟಾಗಲ್ ಆನ್ ಮಾಡಿ ಮತ್ತು ಸಮಯ ಆಯ್ಕೆಮಾಡಿ."
                      : "Turn on Enable Reminders to receive gentle alerts to drink and log water during the day."
                }
                language={language}
                compact
              />
            </div>

            {/* Enable Reminders Switch Row */}
            <div className="p-4 rounded-2xl bg-[var(--mhc-canvas)] border border-[var(--mhc-border)] flex items-center justify-between gap-4">
              <div>
                <div className="font-semibold text-base text-[var(--mhc-ink)]">
                  {language === "hi"
                    ? "रिमाइंडर चालू करें"
                    : language === "kn"
                      ? "ನೆನಪುಗಳನ್ನು ಸಕ್ರಿಯಗೊಳಿಸಿ"
                      : "Enable Reminders"}
                </div>
                <div className="text-xs text-[var(--mhc-ink-secondary)] mt-0.5">
                  {!waterReminders.enabled
                    ? language === "hi"
                      ? "अभी बंद है"
                      : language === "kn"
                        ? "ಈಗ ಆಫ್ ಆಗಿದೆ"
                        : "Currently off"
                    : permState === "granted"
                      ? language === "hi"
                        ? "ब्राउज़र अलर्ट चालू हैं"
                        : language === "kn"
                          ? "ಬ್ರೌಸರ್ ಅಲರ್ಟ್ ಆನ್ ಆಗಿದೆ"
                          : "Browser notifications active"
                      : permState === "denied"
                        ? language === "hi"
                          ? "ऐप के अंदर रिमाइंडर दिखेंगे (ब्राउज़र अलर्ट बंद हैं)"
                          : language === "kn"
                            ? "ಆ್ಯಪ್ ಒಳಗೆ ನೆನಪು ತೋರಿಸಲಾಗುತ್ತದೆ"
                            : "In-app reminders active (browser alerts blocked)"
                        : language === "hi"
                          ? "ऐप रिमाइंडर चालू हैं"
                          : language === "kn"
                            ? "ನೆನಪುಗಳು ಸಕ್ರಿಯವಾಗಿವೆ"
                            : "Reminders turned on"}
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={waterReminders.enabled}
                aria-label="Enable Reminders"
                onClick={handleToggleReminders}
                className={`relative inline-flex items-center min-w-[60px] h-9 rounded-full p-1 transition-colors cursor-pointer shrink-0 ${
                  waterReminders.enabled
                    ? "bg-[var(--mhc-primary)]"
                    : "bg-[var(--mhc-border-strong)]"
                }`}
              >
                <span
                  className={`w-7 h-7 rounded-full bg-white shadow-sm transition-transform ${
                    waterReminders.enabled ? "translate-x-6" : "translate-x-0"
                  }`}
                />
              </button>
            </div>

            {/* Reminder Times Picker */}
            {waterReminders.enabled && (
              <div className="space-y-3 pt-1">
                <div className="flex items-center gap-2 text-sm font-semibold text-[var(--mhc-ink-secondary)]">
                  <Clock className="w-4 h-4 shrink-0" />
                  <span>
                    {language === "hi"
                      ? "रिमाइंडर का समय चुनें"
                      : language === "kn"
                        ? "ನೆನಪಿನ ಸಮಯ ಆಯ್ಕೆಮಾಡಿ"
                        : "Reminder times"}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {allTimeOptions.map((slot) => {
                    const active = waterReminders.times.includes(slot);
                    return (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => handleToggleTimeSlot(slot)}
                        className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-sm font-semibold tabular-nums transition-colors cursor-pointer ${
                          active
                            ? "bg-[var(--mhc-primary-tint)] border-[var(--mhc-primary)] text-[var(--mhc-primary)]"
                            : "bg-[var(--mhc-canvas)] border-[var(--mhc-border)] text-[var(--mhc-ink-secondary)]"
                        }`}
                      >
                        {formatTimeLabel(slot)}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <input
                    type="time"
                    value={customTime}
                    onChange={(e) => setCustomTime(e.target.value)}
                    aria-label="Add custom reminder time"
                    className="min-h-[44px] px-3 rounded-xl border border-[var(--mhc-border-strong)] bg-[var(--mhc-canvas)] text-sm font-semibold tabular-nums text-[var(--mhc-ink)]"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomTime}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--mhc-border-strong)] bg-[var(--mhc-surface)] hover:bg-[var(--mhc-canvas-subtle)] text-sm font-semibold text-[var(--mhc-ink)] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4 shrink-0" />
                    <span>
                      {language === "hi" ? "समय जोड़ें" : language === "kn" ? "ಸಮಯ ಸೇರಿಸಿ" : "Add time"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={onTestWaterReminder}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--mhc-primary-tint)] hover:bg-[var(--mhc-primary-soft)] text-[var(--mhc-primary)] border border-[var(--mhc-primary-soft)] text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer ml-auto"
                  >
                    <BellRing className="w-4 h-4 shrink-0" />
                    <span>
                      {language === "hi"
                        ? "टेस्ट अलर्ट भेजें"
                        : language === "kn"
                          ? "ಪರೀಕ್ಷಾ ಅಲರ್ಟ್"
                          : "Test Reminder"}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </section>

          <div className="space-y-3">
            <button
              type="submit"
              className="w-full min-h-[56px] px-6 py-3.5 rounded-2xl bg-[var(--mhc-primary)] hover:bg-[var(--mhc-primary-hover)] text-white text-lg font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <span>{COPY.saveCta[language]}</span>
              <ArrowRight className="w-5 h-5 shrink-0" />
            </button>

            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={onCancel}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--mhc-border)] bg-[var(--mhc-surface)] text-sm font-medium text-[var(--mhc-ink-secondary)] hover:text-[var(--mhc-ink)] cursor-pointer"
              >
                {language === "hi" ? "वापस जाएं" : language === "kn" ? "ಹಿಂದಕ್ಕೆ" : "Back to Home"}
              </button>

              <button
                type="button"
                onClick={onResetDemo}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--mhc-border)] bg-[var(--mhc-surface)] text-sm font-medium text-[var(--mhc-ink-secondary)] hover:text-[var(--mhc-ink)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4 shrink-0" />
                <span>{COPY.resetDemo[language]}</span>
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
