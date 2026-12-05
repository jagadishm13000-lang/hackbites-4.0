import {
  Building2,
  Calendar,
  CheckCircle2,
  Edit3,
  MapPin,
  Mic,
  Phone,
  PhoneCall,
  Play,
  Send,
  Square,
  Stethoscope,
  Trash2,
  UserPlus,
  UserRound,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type {
  AppLanguage,
  AshaWorker,
  DoctorProfile,
  VisitRequest,
  VoiceMessage,
} from "../types/maternal";
import { SpeakButton } from "./SpeakButton";

interface TalkToAshaScreenProps {
  patientId: string;
  defaultVillage: string;
  asha: AshaWorker | null;
  doctor: DoctorProfile | null;
  language: AppLanguage;
  visitRequests: VisitRequest[];
  voiceMessages: VoiceMessage[];
  onSaveAshaDetails: (asha: AshaWorker, doctor: DoctorProfile | null) => void;
  onClearAshaDetails: () => void;
  onRequestVisit: (req: VisitRequest) => void;
  onSendVoiceMessage: (msg: VoiceMessage) => void;
}

const SLOT_OPTIONS: Array<{
  id: VisitRequest["preferredSlot"];
  emoji: string;
  label: Record<AppLanguage, string>;
}> = [
  {
    id: "today_evening",
    emoji: "🌆",
    label: { en: "Today Evening", hi: "आज शाम", kn: "ಇಂದು ಸಂಜೆ" },
  },
  {
    id: "tomorrow_morning",
    emoji: "🌅",
    label: { en: "Tomorrow Morning", hi: "कल सुबह", kn: "ನಾಳೆ ಬೆಳಿಗ್ಗೆ" },
  },
  {
    id: "friday_visit",
    emoji: "📅",
    label: { en: "Friday Visit", hi: "शुक्रवार विज़िट", kn: "ಶುಕ್ರವಾರ ಭೇಟಿ" },
  },
];

const REASON_OPTIONS: Array<{
  id: VisitRequest["reasonIcon"];
  emoji: string;
  label: Record<AppLanguage, string>;
}> = [
  { id: "chat", emoji: "💛", label: { en: "Friendly chat", hi: "बातचीत के लिए", kn: "ಮಾತನಾಡಲು" } },
  { id: "checkup", emoji: "🩺", label: { en: "BP / Checkup", hi: "बीपी / जाँच", kn: "ತಪಾಸಣೆ" } },
  { id: "nutrition", emoji: "🥗", label: { en: "Food & tablets", hi: "खाना और गोली", kn: "ಆಹಾರ ಮತ್ತು ಮಾತ್ರೆ" } },
  { id: "rest", emoji: "😴", label: { en: "Feeling tired", hi: "थकान लग रही", kn: "ಆಯಾಸವಾಗಿದೆ" } },
];

const LANGUAGE_CHOICES = [
  "Hindi",
  "Kannada",
  "English",
  "Tamil",
  "Telugu",
  "Marathi",
  "Bengali",
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "AS";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function TalkToAshaScreen({
  patientId,
  defaultVillage,
  asha,
  doctor,
  language,
  visitRequests,
  voiceMessages,
  onSaveAshaDetails,
  onClearAshaDetails,
  onRequestVisit,
  onSendVoiceMessage,
}: TalkToAshaScreenProps) {
  const [isEditingDetails, setIsEditingDetails] = useState<boolean>(!asha);

  // Editable ASHA & Linked Doctor form state
  const [ashaName, setAshaName] = useState(asha?.name || "");
  const [centerName, setCenterName] = useState(asha?.centerName || "");
  const [village, setVillage] = useState(asha?.village || defaultVillage || "");
  const [ashaPhone, setAshaPhone] = useState(asha?.phone || "");
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>(
    asha?.languages?.length ? asha.languages : []
  );
  const [customLang, setCustomLang] = useState("");
  const [nextVisitDay, setNextVisitDay] = useState(asha?.nextVisitDay || "");
  const [doctorName, setDoctorName] = useState(doctor?.name || "");
  const [clinicName, setClinicName] = useState(doctor?.clinicName || "");
  const [doctorPhone, setDoctorPhone] = useState(doctor?.phone || "");
  const [formError, setFormError] = useState<string | null>(null);
  const [savedBanner, setSavedBanner] = useState(false);

  // Voice & Visit request state
  const [selectedSlot, setSelectedSlot] =
    useState<VisitRequest["preferredSlot"]>("tomorrow_morning");
  const [selectedReason, setSelectedReason] =
    useState<VisitRequest["reasonIcon"]>("chat");
  const [visitSentBanner, setVisitSentBanner] = useState(false);

  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [recordedAudioUrl, setRecordedAudioUrl] = useState<string | null>(null);
  const [voiceTopic, setVoiceTopic] = useState("Just saying hello");
  const [voiceSentBanner, setVoiceSentBanner] = useState(false);
  const [callBanner, setCallBanner] = useState(false);
  const [missingAshaWarning, setMissingAshaWarning] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    setIsEditingDetails(!asha);
    if (asha) {
      setAshaName(asha.name);
      setCenterName(asha.centerName);
      setVillage(asha.village);
      setAshaPhone(asha.phone);
      setSelectedLanguages(asha.languages);
      setNextVisitDay(asha.nextVisitDay);
    } else {
      setAshaName("");
      setCenterName("");
      setVillage(defaultVillage || "");
      setAshaPhone("");
      setSelectedLanguages([]);
      setNextVisitDay("");
    }
  }, [asha, defaultVillage]);

  useEffect(() => {
    if (doctor) {
      setDoctorName(doctor.name);
      setClinicName(doctor.clinicName);
      setDoctorPhone(doctor.phone);
    } else {
      setDoctorName("");
      setClinicName("");
      setDoctorPhone("");
    }
  }, [doctor]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, []);

  const toggleLanguageChip = (langLabel: string) => {
    setSelectedLanguages((prev) =>
      prev.includes(langLabel)
        ? prev.filter((item) => item !== langLabel)
        : [...prev, langLabel]
    );
  };

  const handleSaveDetails = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = ashaName.trim();
    const trimmedPhone = ashaPhone.trim();
    const trimmedCenter = centerName.trim();

    if (!trimmedName || !trimmedPhone) {
      setFormError(
        language === "hi"
          ? "कृपया आशा कार्यकर्ता का नाम और फ़ोन नंबर दर्ज करें।"
          : language === "kn"
            ? "ದಯವಿಟ್ಟು ಆಶಾ ಕಾರ್ಯಕರ್ತೆಯ ಹೆಸರು ಮತ್ತು ಫೋನ್ ಸಂಖ್ಯೆ ನಮೂದಿಸಿ."
            : "Please enter the ASHA worker's name and phone number."
      );
      return;
    }

    const extraLangs = customLang
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const mergedLangs = Array.from(new Set([...selectedLanguages, ...extraLangs]));

    const nextAsha: AshaWorker = {
      id: asha?.id && asha.id !== "asha_unlinked" ? asha.id : `asha_custom_${Date.now()}`,
      name: trimmedName,
      village: village.trim() || defaultVillage || "",
      centerName: trimmedCenter || "Sub-Health Center",
      phone: trimmedPhone,
      photoUrl: asha?.photoUrl || "",
      nextVisitDay: nextVisitDay.trim(),
      languages: mergedLangs,
    };

    const nextDoctor: DoctorProfile | null = doctorName.trim()
      ? {
          id: doctor?.id || `doc_custom_${Date.now()}`,
          name: doctorName.trim(),
          clinicName: clinicName.trim() || "Primary Health Centre",
          phone: doctorPhone.trim(),
        }
      : null;

    setFormError(null);
    setMissingAshaWarning(false);
    setCustomLang("");
    onSaveAshaDetails(nextAsha, nextDoctor);
    setIsEditingDetails(false);
    setSavedBanner(true);
    window.setTimeout(() => setSavedBanner(false), 3500);
  };

  const handleStartRecording = async () => {
    setVoiceSentBanner(false);
    setRecordedAudioUrl(null);
    setRecordSeconds(0);
    setIsRecording(true);

    timerRef.current = window.setInterval(() => {
      setRecordSeconds((s) => s + 1);
    }, 1000);

    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const recorder = new MediaRecorder(stream);
        chunksRef.current = [];
        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) chunksRef.current.push(e.data);
        };
        recorder.onstop = () => {
          const blob = new Blob(chunksRef.current, { type: "audio/webm" });
          const url = URL.createObjectURL(blob);
          setRecordedAudioUrl(url);
          stream.getTracks().forEach((t) => t.stop());
        };
        mediaRecorderRef.current = recorder;
        recorder.start();
      }
    } catch {
      mediaRecorderRef.current = null;
    }
  };

  const handleStopRecording = () => {
    setIsRecording(false);
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
  };

  const handleSendVoice = () => {
    if (!asha) {
      setMissingAshaWarning(true);
      setIsEditingDetails(true);
      return;
    }
    const duration = Math.max(2, recordSeconds);
    onSendVoiceMessage({
      id: `voice_${Date.now()}`,
      patientId,
      ashaId: asha.id,
      durationSeconds: duration,
      createdAt: new Date().toISOString(),
      topicLabel: voiceTopic,
      audioUrl: recordedAudioUrl || undefined,
    });
    setRecordSeconds(0);
    setRecordedAudioUrl(null);
    setVoiceSentBanner(true);
  };

  const handleSendVisitRequest = () => {
    if (!asha) {
      setMissingAshaWarning(true);
      setIsEditingDetails(true);
      return;
    }
    onRequestVisit({
      id: `visit_${Date.now()}`,
      patientId,
      ashaId: asha.id,
      preferredSlot: selectedSlot,
      reasonIcon: selectedReason,
      createdAt: new Date().toISOString(),
      status: "requested",
    });
    setVisitSentBanner(true);
  };

  const cleanTel = asha ? asha.phone.replace(/\s+/g, "") : "";

  return (
    <div className="space-y-6 pb-8">
      {/* ASHA Worker Card OR Enter / Edit Form */}
      {isEditingDetails || !asha ? (
        <section className="mhc-card p-6 md:p-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-12 h-12 rounded-2xl bg-[var(--mhc-primary-soft)] text-[var(--mhc-primary)] flex items-center justify-center shrink-0">
                <UserPlus className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-2xl md:text-3xl font-bold text-[var(--mhc-ink)]">
                  {asha
                    ? language === "hi"
                      ? "आशा कार्यकर्ता विवरण बदलें"
                      : language === "kn"
                        ? "ಆಶಾ ಕಾರ್ಯಕರ್ತೆಯ ವಿವರ ಬದಲಿಸಿ"
                        : "Edit ASHA Worker Details"
                    : language === "hi"
                      ? "अपनी आशा कार्यकर्ता की जानकारी दर्ज करें"
                      : language === "kn"
                        ? "ನಿಮ್ಮ ಆಶಾ ಕಾರ್ಯಕರ್ತೆಯ ವಿವರ ನಮೂದಿಸಿ"
                        : "Enter Your ASHA Worker Details"}
                </h1>
                <p className="text-sm text-[var(--mhc-ink-secondary)] mt-1">
                  {language === "hi"
                    ? "अपनी स्थानीय आशा दीदी का नाम, फ़ोन नंबर और स्वास्थ्य केंद्र दर्ज करें।"
                    : language === "kn"
                      ? "ನಿಮ್ಮ ಗ್ರಾಮದ ಆಶಾ ಕಾರ್ಯಕರ್ತೆಯ ಹೆಸರು, ಫೋನ್ ಸಂಖ್ಯೆ ಮತ್ತು ಕೇಂದ್ರವನ್ನು ನಮೂದಿಸಿ."
                      : "Add your real ASHA worker's name, phone number, and health center so you can call, share summaries, and request home visits."}
                </p>
              </div>
            </div>

            <SpeakButton
              text={
                language === "hi"
                  ? "अपनी आशा कार्यकर्ता का नाम, फ़ोन नंबर और केंद्र का नाम भरें और सेव करें।"
                  : language === "kn"
                    ? "ನಿಮ್ಮ ಆಶಾ ಕಾರ್ಯಕರ್ತೆಯ ಹೆಸರು, ಫೋನ್ ಸಂಖ್ಯೆ ಮತ್ತು ಆರೋಗ್ಯ ಕೇಂದ್ರದ ವಿವರಗಳನ್ನು ನಮೂದಿಸಿ ಉಳಿಸಿ."
                    : "Enter your ASHA worker's name, phone number, and health center, then tap Save Details."
              }
              language={language}
              compact
            />
          </div>

          {missingAshaWarning && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-[#FEF3C7] border border-[#F59E0B] text-sm font-semibold text-[#B45309]"
            >
              {language === "hi"
                ? "संदेश या विज़िट भेजने से पहले कृपया ऊपर अपनी आशा दीदी की जानकारी सहेजें।"
                : language === "kn"
                  ? "ಸಂದೇಶ ಅಥವಾ ಭೇಟಿ ಕಳುಹಿಸುವ ಮೊದಲು ದಯವಿಟ್ಟು ಆಶಾ ಕಾರ್ಯಕರ್ತೆಯ ವಿವರ ಉಳಿಸಿ."
                  : "Please save your ASHA worker's details first before sending a voice message or visit request."}
            </div>
          )}

          {formError && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-[#FFF1F2] border border-[#FECDD3] text-sm font-semibold text-[#BE123C]"
            >
              {formError}
            </div>
          )}

          <form onSubmit={handleSaveDetails} className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="block space-y-1.5">
                <span className="text-sm font-semibold text-[var(--mhc-ink)]">
                  {language === "hi"
                    ? "आशा कार्यकर्ता का नाम *"
                    : language === "kn"
                      ? "ಆಶಾ ಕಾರ್ಯಕರ್ತೆಯ ಹೆಸರು *"
                      : "ASHA Worker Name *"}
                </span>
                <div className="relative">
                  <UserRound className="w-4 h-4 text-[var(--mhc-ink-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={ashaName}
                    onChange={(e) => setAshaName(e.target.value)}
                    placeholder={
                      language === "hi"
                        ? "आशा दीदी का नाम लिखें"
                        : language === "kn"
                          ? "ಆಶಾ ಕಾರ್ಯಕರ್ತೆಯ ಹೆಸರು ಬರೆಯಿರಿ"
                          : "Enter ASHA worker name"
                    }
                    className="w-full min-h-[48px] pl-10 pr-4 rounded-xl border border-[var(--mhc-border-strong)] bg-[var(--mhc-canvas)] text-base text-[var(--mhc-ink)]"
                  />
                </div>
              </label>

              <label className="block space-y-1.5">
                <span className="text-sm font-semibold text-[var(--mhc-ink)]">
                  {language === "hi"
                    ? "फ़ोन नंबर *"
                    : language === "kn"
                      ? "ಫೋನ್ ಸಂಖ್ಯೆ *"
                      : "Phone Number *"}
                </span>
                <div className="relative">
                  <Phone className="w-4 h-4 text-[var(--mhc-ink-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    required
                    value={ashaPhone}
                    onChange={(e) => setAshaPhone(e.target.value)}
                    placeholder="+91 98XXX XXXXX"
                    className="w-full min-h-[48px] pl-10 pr-4 rounded-xl border border-[var(--mhc-border-strong)] bg-[var(--mhc-canvas)] text-base tabular-nums text-[var(--mhc-ink)]"
                  />
                </div>
              </label>

              <label className="block space-y-1.5">
                <span className="text-sm font-semibold text-[var(--mhc-ink)]">
                  {language === "hi"
                    ? "स्वास्थ्य केंद्र / उप-केंद्र"
                    : language === "kn"
                      ? "ಆರೋಗ್ಯ ಕೇಂದ್ರ / ಉಪ-ಕೇಂದ್ರ"
                      : "Health Center / Sub-Center"}
                </span>
                <div className="relative">
                  <Building2 className="w-4 h-4 text-[var(--mhc-ink-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={centerName}
                    onChange={(e) => setCenterName(e.target.value)}
                    placeholder="e.g. Sub-Health Center / Anganwadi"
                    className="w-full min-h-[48px] pl-10 pr-4 rounded-xl border border-[var(--mhc-border-strong)] bg-[var(--mhc-canvas)] text-base text-[var(--mhc-ink)]"
                  />
                </div>
              </label>

              <label className="block space-y-1.5">
                <span className="text-sm font-semibold text-[var(--mhc-ink)]">
                  {language === "hi"
                    ? "गाँव / क्षेत्र"
                    : language === "kn"
                      ? "ಗ್ರಾಮ / ಪ್ರದೇಶ"
                      : "Village / Area"}
                </span>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-[var(--mhc-ink-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={village}
                    onChange={(e) => setVillage(e.target.value)}
                    placeholder="Enter village or ward"
                    className="w-full min-h-[48px] pl-10 pr-4 rounded-xl border border-[var(--mhc-border-strong)] bg-[var(--mhc-canvas)] text-base text-[var(--mhc-ink)]"
                  />
                </div>
              </label>
            </div>

            {/* Languages Spoken */}
            <div className="space-y-2">
              <span className="block text-sm font-semibold text-[var(--mhc-ink)]">
                {language === "hi"
                  ? "बोली जाने वाली भाषाएं"
                  : language === "kn"
                    ? "ಮಾತನಾಡುವ ಭಾಷೆಗಳು"
                    : "Languages Spoken"}
              </span>
              <div className="flex flex-wrap gap-2">
                {LANGUAGE_CHOICES.map((langOption) => {
                  const active = selectedLanguages.includes(langOption);
                  return (
                    <button
                      key={langOption}
                      type="button"
                      onClick={() => toggleLanguageChip(langOption)}
                      className={`min-h-[40px] px-3.5 py-1.5 rounded-xl border text-sm font-semibold cursor-pointer transition-colors ${
                        active
                          ? "bg-[var(--mhc-primary-tint)] border-[var(--mhc-primary)] text-[var(--mhc-primary)]"
                          : "bg-[var(--mhc-canvas)] border-[var(--mhc-border)] text-[var(--mhc-ink-secondary)]"
                      }`}
                    >
                      {langOption}
                    </button>
                  );
                })}
                <input
                  type="text"
                  value={customLang}
                  onChange={(e) => setCustomLang(e.target.value)}
                  placeholder="Other language..."
                  className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[var(--mhc-border-strong)] bg-[var(--mhc-canvas)] text-sm text-[var(--mhc-ink)]"
                />
              </div>
            </div>

            {/* Visit schedule & Optional Linked Doctor */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-[var(--mhc-border)]">
              <label className="block space-y-1.5">
                <span className="text-sm font-semibold text-[var(--mhc-ink)]">
                  {language === "hi"
                    ? "नियमित विज़िट का दिन (वैकल्पिक)"
                    : language === "kn"
                      ? "ಭೇಟಿಯ ದಿನ / ಸಮಯ (ಐಚ್ಛಿಕ)"
                      : "Usual Visit Day / Time (Optional)"}
                </span>
                <input
                  type="text"
                  value={nextVisitDay}
                  onChange={(e) => setNextVisitDay(e.target.value)}
                  placeholder="e.g. Friday, 10:30 AM"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[var(--mhc-border-strong)] bg-[var(--mhc-canvas)] text-sm text-[var(--mhc-ink)]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-sm font-semibold text-[var(--mhc-ink)]">
                  {language === "hi"
                    ? "जुड़े हुए डॉक्टर का नाम (वैकल्पिक)"
                    : language === "kn"
                      ? "ವೈದ್ಯರ ಹೆಸರು (ಐಚ್ಛಿಕ)"
                      : "Linked Doctor Name (Optional)"}
                </span>
                <div className="relative">
                  <Stethoscope className="w-4 h-4 text-[var(--mhc-ink-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={doctorName}
                    onChange={(e) => setDoctorName(e.target.value)}
                    placeholder="e.g. Dr. ..."
                    className="w-full min-h-[44px] pl-9 pr-3.5 rounded-xl border border-[var(--mhc-border-strong)] bg-[var(--mhc-canvas)] text-sm text-[var(--mhc-ink)]"
                  />
                </div>
              </label>

              <label className="block space-y-1.5">
                <span className="text-sm font-semibold text-[var(--mhc-ink)]">
                  {language === "hi"
                    ? "अस्पताल / PHC नाम (वैकल्पिक)"
                    : language === "kn"
                      ? "ಆಸ್ಪತ್ರೆ / ಕ್ಲಿನಿಕ್ ಹೆಸರು (ಐಚ್ಛಿಕ)"
                      : "Clinic / PHC Name (Optional)"}
                </span>
                <input
                  type="text"
                  value={clinicName}
                  onChange={(e) => setClinicName(e.target.value)}
                  placeholder="e.g. Primary Health Centre"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[var(--mhc-border-strong)] bg-[var(--mhc-canvas)] text-sm text-[var(--mhc-ink)]"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="submit"
                  className="min-h-[48px] px-6 py-3 rounded-2xl bg-[var(--mhc-primary)] hover:bg-[var(--mhc-primary-hover)] text-white text-base font-bold inline-flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <CheckCircle2 className="w-5 h-5 shrink-0" />
                  <span>
                    {language === "hi"
                      ? "आशा विवरण सहेजें"
                      : language === "kn"
                        ? "ವಿವರಗಳನ್ನು ಉಳಿಸಿ"
                        : "Save ASHA Details"}
                  </span>
                </button>

                {asha && (
                  <button
                    type="button"
                    onClick={() => {
                      setFormError(null);
                      setIsEditingDetails(false);
                    }}
                    className="min-h-[48px] px-4 py-3 rounded-2xl border border-[var(--mhc-border-strong)] bg-[var(--mhc-surface)] text-sm font-semibold text-[var(--mhc-ink)] cursor-pointer"
                  >
                    {language === "hi" ? "रद्द करें" : language === "kn" ? "ರದ್ದುಮಾಡಿ" : "Cancel"}
                  </button>
                )}
              </div>

              {asha && (
                <button
                  type="button"
                  onClick={() => {
                    onClearAshaDetails();
                    setIsEditingDetails(true);
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] text-xs font-bold text-[#BE123C] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4 shrink-0" />
                  <span>
                    {language === "hi"
                      ? "विवरण हटाएं"
                      : language === "kn"
                        ? "ವಿವರ ತೆರವುಗೊಳಿಸಿ"
                        : "Clear Saved Details"}
                  </span>
                </button>
              )}
            </div>
          </form>
        </section>
      ) : (
        <section className="mhc-card p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-[var(--mhc-primary-soft)] text-[var(--mhc-primary)] font-display text-2xl sm:text-3xl font-bold flex items-center justify-center shrink-0">
              {getInitials(asha.name)}
            </div>
            <div className="space-y-1.5">
              <div className="text-sm font-semibold text-[var(--mhc-primary)]">
                {language === "hi"
                  ? "आपकी आशा दीदी"
                  : language === "kn"
                    ? "ನಿಮ್ಮ ಆಶಾ ಕಾರ್ಯಕರ್ತೆ"
                    : "Your Linked ASHA Worker"}
              </div>
              <h1 className="text-2xl md:text-3xl font-bold text-[var(--mhc-ink)]">
                {asha.name}
              </h1>
              <div className="flex flex-wrap items-center gap-2 text-sm text-[var(--mhc-ink-secondary)]">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-4 h-4 shrink-0" />
                  {asha.centerName}
                  {asha.village ? ` (${asha.village})` : ""}
                </span>
                {asha.languages.length > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{asha.languages.join(", ")}</span>
                  </>
                )}
              </div>
              <div className="text-base font-bold text-[var(--mhc-ink)] tabular-nums pt-0.5">
                {asha.phone}
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row md:flex-col gap-2.5 shrink-0">
            <a
              href={`tel:${cleanTel}`}
              onClick={() => setCallBanner(true)}
              className="min-h-[52px] px-6 py-3 rounded-2xl bg-[var(--mhc-primary)] hover:bg-[var(--mhc-primary-hover)] text-white text-base font-bold inline-flex items-center justify-center gap-2.5 transition-colors"
            >
              <PhoneCall className="w-5 h-5 shrink-0" />
              <span>
                {language === "hi"
                  ? `कॉल करें (${asha.name})`
                  : language === "kn"
                    ? `ಕರೆ ಮಾಡಿ (${asha.name})`
                    : `Call ${asha.name}`}
              </span>
            </a>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsEditingDetails(true)}
                className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-[var(--mhc-canvas-subtle)] hover:bg-[var(--mhc-border)] border border-[var(--mhc-border-strong)] text-sm font-semibold text-[var(--mhc-ink)] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Edit3 className="w-4 h-4 shrink-0" />
                <span>
                  {language === "hi"
                    ? "बदलें"
                    : language === "kn"
                      ? "ಬದಲಿಸಿ"
                      : "Edit Details"}
                </span>
              </button>

              <SpeakButton
                text={`${asha.name}, ${asha.centerName}. ${asha.nextVisitDay || ""}`}
                language={language}
              />
            </div>
          </div>
        </section>
      )}

      {savedBanner && (
        <div
          role="status"
          className="p-4 rounded-2xl bg-[var(--mhc-good-bg)] border border-[var(--mhc-good-border)] text-sm font-semibold text-[var(--mhc-good)] flex items-center gap-2"
        >
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>
            {language === "hi"
              ? "आशा कार्यकर्ता की जानकारी सहेजी गई!"
              : language === "kn"
                ? "ಆಶಾ ಕಾರ್ಯಕರ್ತೆಯ ವಿವರಗಳನ್ನು ಉಳಿಸಲಾಗಿದೆ!"
                : "ASHA worker details saved!"}
          </span>
        </div>
      )}

      {callBanner && asha && (
        <div
          role="status"
          className="p-4 rounded-2xl bg-[var(--mhc-primary-tint)] border border-[var(--mhc-primary-soft)] text-sm font-medium text-[var(--mhc-primary)]"
        >
          {language === "hi"
            ? `${asha.name} (${asha.phone}) को कॉल करने के लिए डायलर खुल रहा है।`
            : language === "kn"
              ? `${asha.name} (${asha.phone}) ಅವರಿಗೆ ಕರೆ ಮಾಡಲು ಸಿದ್ಧವಾಗಿದೆ.`
              : `Dialing ${asha.name} at ${asha.phone}. You can also send a voice note or request a home visit below.`}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Voice Message Recorder */}
        <section className="lg:col-span-6 mhc-card p-6 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-bold text-[var(--mhc-ink)]">
              {language === "hi"
                ? "आवाज़ में संदेश भेजें"
                : language === "kn"
                  ? "ಧ್ವನಿ ಸಂದೇಶ ಕಳುಹಿಸಿ"
                  : "Send a Voice Message"}
            </h2>
            <SpeakButton
              text={
                language === "hi"
                  ? "माइक दबाकर बोलें और अपनी आशा दीदी को आवाज़ का संदेश भेजें।"
                  : language === "kn"
                    ? "ಮೈಕ್ ಒತ್ತಿ ಮಾತನಾಡಿ ಮತ್ತು ನಿಮ್ಮ ಆಶಾ ಅಕ್ಕನಿಗೆ ಧ್ವನಿ ಸಂದೇಶ ಕಳುಹಿಸಿ."
                    : "Tap the big microphone button to record a short voice message for your ASHA worker."
              }
              language={language}
              compact
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              { emoji: "💛", text: "Just saying hello" },
              { emoji: "❓", text: "Question about tablets" },
              { emoji: "🤕", text: "Not feeling well" },
            ].map((topic) => (
              <button
                key={topic.text}
                type="button"
                onClick={() => setVoiceTopic(topic.text)}
                className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-sm font-medium inline-flex items-center gap-2 cursor-pointer ${
                  voiceTopic === topic.text
                    ? "bg-[var(--mhc-primary-tint)] border-[var(--mhc-primary)] text-[var(--mhc-primary)]"
                    : "bg-[var(--mhc-canvas)] border-[var(--mhc-border)] text-[var(--mhc-ink)]"
                }`}
              >
                <span aria-hidden="true">{topic.emoji}</span>
                <span>{topic.text}</span>
              </button>
            ))}
          </div>

          <div className="p-6 rounded-2xl bg-[var(--mhc-canvas)] border border-[var(--mhc-border)] flex flex-col items-center text-center gap-4">
            {!isRecording ? (
              <button
                type="button"
                onClick={handleStartRecording}
                className="w-20 h-20 rounded-full bg-[var(--mhc-primary)] hover:bg-[var(--mhc-primary-hover)] text-white flex items-center justify-center shadow-md transition-transform active:scale-95 cursor-pointer"
                aria-label="Start recording voice message"
              >
                <Mic className="w-9 h-9" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStopRecording}
                className="w-20 h-20 rounded-full bg-[var(--mhc-care)] text-white flex items-center justify-center shadow-md transition-transform active:scale-95 cursor-pointer"
                aria-label="Stop recording"
              >
                <Square className="w-8 h-8 fill-current" />
              </button>
            )}

            <div className="text-base font-semibold text-[var(--mhc-ink)] tabular-nums">
              {isRecording
                ? `Recording... ${recordSeconds}s (Tap square to finish)`
                : recordSeconds > 0 || recordedAudioUrl
                  ? `Ready to send (${Math.max(2, recordSeconds)}s)`
                  : language === "hi"
                    ? "बोलने के लिए माइक दबाएं"
                    : language === "kn"
                      ? "ಮಾತನಾಡಲು ಮೈಕ್ ಒತ್ತಿ"
                      : "Tap microphone to record"}
            </div>

            {!isRecording && (recordSeconds > 0 || recordedAudioUrl) && (
              <div className="flex flex-wrap items-center justify-center gap-3">
                {recordedAudioUrl && (
                  <audio controls src={recordedAudioUrl} className="h-10 max-w-full" />
                )}
                <button
                  type="button"
                  onClick={handleSendVoice}
                  className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[var(--mhc-primary)] hover:bg-[var(--mhc-primary-hover)] text-white font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>
                    {language === "hi"
                      ? "संदेश भेजें"
                      : language === "kn"
                        ? "ಸಂದೇಶ ಕಳುಹಿಸಿ"
                        : asha
                          ? `Send to ${asha.name}`
                          : "Send Voice Message"}
                  </span>
                </button>
              </div>
            )}
          </div>

          {voiceSentBanner && asha && (
            <div
              role="status"
              className="p-4 rounded-xl bg-[var(--mhc-good-bg)] border border-[var(--mhc-good-border)] text-sm font-semibold text-[var(--mhc-good)] flex items-center gap-2"
            >
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>
                {language === "hi"
                  ? "आपका आवाज़ संदेश आशा दीदी को भेज दिया गया है!"
                  : language === "kn"
                    ? "ನಿಮ್ಮ ಧ್ವನಿ ಸಂದೇಶವನ್ನು ಆಶಾ ಅಕ್ಕನಿಗೆ ಕಳುಹಿಸಲಾಗಿದೆ!"
                    : `Voice message sent to ${asha.name}!`}
              </span>
            </div>
          )}

          {voiceMessages.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-[var(--mhc-border)]">
              <div className="text-sm font-semibold text-[var(--mhc-ink-secondary)]">
                Sent voice notes
              </div>
              {voiceMessages.slice(-3).map((vm) => (
                <div
                  key={vm.id}
                  className="p-3 rounded-xl bg-[var(--mhc-canvas)] border border-[var(--mhc-border)] flex items-center justify-between gap-3 text-sm"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Play className="w-4 h-4 text-[var(--mhc-primary)] shrink-0" />
                    <span className="font-medium truncate">{vm.topicLabel}</span>
                  </div>
                  <span className="text-xs text-[var(--mhc-ink-secondary)] tabular-nums shrink-0">
                    {vm.durationSeconds}s
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Request Home Visit */}
        <section className="lg:col-span-6 mhc-card p-6 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-bold text-[var(--mhc-ink)] flex items-center gap-2">
              <Calendar className="w-5 h-5 text-[var(--mhc-primary)] shrink-0" />
              <span>
                {language === "hi"
                  ? "घर पर मिलने बुलाएं"
                  : language === "kn"
                    ? "ಮನೆ ಭೇಟಿ ಕೇಳಿ"
                    : "Request a Home Visit"}
              </span>
            </h2>
          </div>

          <div className="space-y-3">
            <div className="text-sm font-semibold text-[var(--mhc-ink-secondary)]">
              {language === "hi"
                ? "कब मिलना चाहेंगी?"
                : language === "kn"
                  ? "ಯಾವಾಗ ಭೇಟಿ ಬೇಕು?"
                  : "Tap when works best"}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {SLOT_OPTIONS.map((slot) => (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => setSelectedSlot(slot.id)}
                  className={`min-h-[64px] p-3 rounded-xl border flex items-center gap-2.5 text-left cursor-pointer ${
                    selectedSlot === slot.id
                      ? "bg-[var(--mhc-primary-tint)] border-[var(--mhc-primary)] font-semibold text-[var(--mhc-primary)]"
                      : "bg-[var(--mhc-canvas)] border-[var(--mhc-border)] text-[var(--mhc-ink)]"
                  }`}
                >
                  <span className="text-2xl shrink-0" aria-hidden="true">
                    {slot.emoji}
                  </span>
                  <span className="text-sm">{slot.label[language]}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <div className="text-sm font-semibold text-[var(--mhc-ink-secondary)]">
              {language === "hi"
                ? "किस बारे में मिलना है?"
                : language === "kn"
                  ? "ಯಾವ ವಿಷಯಕ್ಕಾಗಿ?"
                  : "What would you like help with?"}
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {REASON_OPTIONS.map((reason) => (
                <button
                  key={reason.id}
                  type="button"
                  onClick={() => setSelectedReason(reason.id)}
                  className={`min-h-[56px] p-3 rounded-xl border flex items-center gap-2.5 text-left cursor-pointer ${
                    selectedReason === reason.id
                      ? "bg-[var(--mhc-primary-tint)] border-[var(--mhc-primary)] font-semibold text-[var(--mhc-primary)]"
                      : "bg-[var(--mhc-canvas)] border-[var(--mhc-border)] text-[var(--mhc-ink)]"
                  }`}
                >
                  <span className="text-2xl shrink-0" aria-hidden="true">
                    {reason.emoji}
                  </span>
                  <span className="text-sm">{reason.label[language]}</span>
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={handleSendVisitRequest}
            className="w-full min-h-[52px] px-5 py-3 rounded-2xl bg-[var(--mhc-primary)] hover:bg-[var(--mhc-primary-hover)] text-white text-base font-bold cursor-pointer transition-colors"
          >
            {language === "hi"
              ? "विज़िट का अनुरोध भेजें"
              : language === "kn"
                ? "ಭೇಟಿ ವಿನಂತಿ ಕಳುಹಿಸಿ"
                : asha
                  ? `Ask ${asha.name} for a Visit`
                  : "Ask ASHA for a Visit"}
          </button>

          {visitSentBanner && asha && (
            <div
              role="status"
              className="p-4 rounded-xl bg-[var(--mhc-good-bg)] border border-[var(--mhc-good-border)] text-sm font-semibold text-[var(--mhc-good)] flex items-center gap-2"
            >
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>
                {language === "hi"
                  ? `${asha.name} को आपका संदेश मिल गया है!`
                  : language === "kn"
                    ? `${asha.name} ಅವರಿಗೆ ನಿಮ್ಮ ವಿನಂತಿ ತಲುಪಿದೆ!`
                    : `Visit request sent to ${asha.name}!`}
              </span>
            </div>
          )}

          {/* User's Saved Schedule / Submitted Visit Requests (no demo output) */}
          {(visitRequests.length > 0 || asha?.nextVisitDay || doctor) && (
            <div className="pt-4 border-t border-[var(--mhc-border)] space-y-2 text-sm text-[var(--mhc-ink-secondary)]">
              {asha?.nextVisitDay && (
                <div>
                  Scheduled:{" "}
                  <strong className="text-[var(--mhc-ink)]">{asha.nextVisitDay}</strong>
                </div>
              )}
              {visitRequests.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-[var(--mhc-ink-secondary)]">
                    Your visit requests ({visitRequests.length}):
                  </div>
                  {visitRequests.slice(0, 3).map((req) => {
                    const slotLabel =
                      SLOT_OPTIONS.find((s) => s.id === req.preferredSlot)?.label[
                        language
                      ] || req.preferredSlot;
                    const reasonLabel =
                      REASON_OPTIONS.find((r) => r.id === req.reasonIcon)?.label[
                        language
                      ] || req.reasonIcon;
                    return (
                      <div
                        key={req.id}
                        className="p-2.5 rounded-xl bg-[var(--mhc-canvas)] border border-[var(--mhc-border)] flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="font-semibold text-[var(--mhc-ink)]">
                          {slotLabel} · {reasonLabel}
                        </span>
                        <span className="text-[#0F766E] font-bold capitalize">
                          {req.status}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
              {doctor && (
                <div>
                  Linked Doctor:{" "}
                  <strong className="text-[var(--mhc-ink)]">{doctor.name}</strong>
                  {doctor.clinicName ? ` · ${doctor.clinicName}` : ""}
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
