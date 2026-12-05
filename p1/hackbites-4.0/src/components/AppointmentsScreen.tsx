import {
  ArrowLeft,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Cloud,
  CloudOff,
  MapPin,
  Mic,
  Navigation,
  PhoneCall,
  Plus,
  RefreshCw,
  Send,
  Square,
  XCircle,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type {
  AppLanguage,
  Appointment,
  AppointmentType,
  AshaWorker,
  DoctorProfile,
  PortalTab,
  PregnantWoman,
} from "../types/maternal";
import {
  APPOINTMENT_TYPE_LIST,
  addDaysLocalIso,
  buildDirectionsUrl,
  getAppointmentTypeMeta,
  getNextUpcomingAppointment,
  getStatusBadgeStyle,
  resolveDoctorForId,
} from "../utils/appointments";
import { getLocalIsoDate } from "../utils/mealPlanner";
import { formatReadableDate, formatShortCalendarDate } from "./MonthCalendarCard";
import { SpeakButton } from "./SpeakButton";

interface AppointmentsScreenProps {
  woman: PregnantWoman;
  asha: AshaWorker;
  doctors: DoctorProfile[];
  appointments: Appointment[];
  language: AppLanguage;
  isOnline: boolean;
  onBookAppointment: (appt: Appointment) => void;
  onUpdateAppointment: (updated: Appointment) => void;
  onNavigate: (tab: PortalTab) => void;
}

const TIME_SLOTS = [
  { time: "09:30 AM", emoji: "🌅", label: { en: "Morning", hi: "सुबह", kn: "ಬೆಳಿಗ್ಗೆ" } },
  { time: "11:00 AM", emoji: "☀️", label: { en: "Mid-morning", hi: "दोपहर पहले", kn: "ಮಧ್ಯಾಹ್ನ ಮುನ್ನ" } },
  { time: "02:30 PM", emoji: "🌤️", label: { en: "Afternoon", hi: "दोपहर", kn: "ಮಧ್ಯಾಹ್ನ" } },
  { time: "04:30 PM", emoji: "🌆", label: { en: "Evening", hi: "शाम", kn: "ಸಂಜೆ" } },
];

const VOICE_TOPICS: Array<{ emoji: string; label: Record<AppLanguage, string> }> = [
  {
    emoji: "🩺",
    label: { en: "Regular checkup", hi: "नियमित जाँच", kn: "ನಿಯಮಿತ ತಪಾಸಣೆ" },
  },
  {
    emoji: "🤕",
    label: { en: "Swelling / headache", hi: "सूजन / सिर दर्द", kn: "ಊತ / ತಲೆನೋವು" },
  },
  {
    emoji: "🩻",
    label: { en: "Need scan / test", hi: "सोनोग्राफी / जाँच", kn: "ಸ್ಕ್ಯಾನ್ ಬೇಕು" },
  },
  {
    emoji: "💊",
    label: { en: "Need iron / calcium tablets", hi: "गोली चाहिए", kn: "ಮಾತ್ರೆ ಬೇಕು" },
  },
];

export function AppointmentsScreen({
  woman,
  asha,
  doctors,
  appointments,
  language,
  isOnline,
  onBookAppointment,
  onUpdateAppointment,
  onNavigate,
}: AppointmentsScreenProps) {
  const todayDate = new Date();
  const todayIso = getLocalIsoDate(todayDate);
  const linkedDoctor = resolveDoctorForId(woman.linkedDoctorId, doctors);

  const [mode, setMode] = useState<"home" | "book">("home");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [submitBanner, setSubmitBanner] = useState<{
    kind: "offline" | "awaiting" | "confirmed";
    message: string;
  } | null>(null);

  // Booking form state
  const defaultType: AppointmentType =
    woman.stage === "postpartum"
      ? "postpartum visit"
      : woman.riskLevel === "high"
        ? "high-risk follow-up"
        : "routine checkup";

  const [selectedType, setSelectedType] = useState<AppointmentType>(defaultType);
  const [preferredDate, setPreferredDate] = useState<string>(() =>
    addDaysLocalIso(todayDate, 2)
  );
  const [dateWindowOffset, setDateWindowOffset] = useState(0); // 6-day pages starting tomorrow
  const [preferredTime, setPreferredTime] = useState("11:00 AM");
  const [notes, setNotes] = useState("");
  const [voiceTopic, setVoiceTopic] = useState("");

  // Optional voice note recorder state
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [hasVoiceClip, setHasVoiceClip] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, []);

  const patientAppointments = useMemo(
    () => appointments.filter((a) => a.patientId === woman.id),
    [appointments, woman.id]
  );

  const nextAppointment = useMemo(
    () => getNextUpcomingAppointment(patientAppointments, woman.id, todayIso),
    [patientAppointments, woman.id, todayIso]
  );

  const upcomingList = useMemo(
    () =>
      patientAppointments
        .filter((a) => a.status === "upcoming")
        .sort((a, b) => a.date.localeCompare(b.date)),
    [patientAppointments]
  );

  const missedList = useMemo(
    () =>
      patientAppointments
        .filter((a) => a.status === "missed")
        .sort((a, b) => b.date.localeCompare(a.date)),
    [patientAppointments]
  );

  const pastHistoryList = useMemo(
    () =>
      patientAppointments
        .filter((a) => a.status !== "upcoming")
        .sort((a, b) => b.date.localeCompare(a.date)),
    [patientAppointments]
  );

  const pendingSyncCount = useMemo(
    () => patientAppointments.filter((a) => a.synced === false).length,
    [patientAppointments]
  );

  const largeDateCards = useMemo(() => {
    const startOffset = 1 + dateWindowOffset * 6;
    return Array.from({ length: 6 }).map((_, idx) => {
      const d = new Date(
        todayDate.getFullYear(),
        todayDate.getMonth(),
        todayDate.getDate() + startOffset + idx
      );
      const iso = getLocalIsoDate(d);
      const existing = patientAppointments.find(
        (a) => a.date === iso && a.status === "upcoming"
      );
      return {
        iso,
        weekday: d.toLocaleDateString("en-US", { weekday: "short" }),
        dayNum: d.getDate(),
        monthName: d.toLocaleDateString("en-US", { month: "short" }),
        hasExisting: Boolean(existing),
      };
    });
  }, [dateWindowOffset, todayIso, patientAppointments]);

  const handleStartRecording = async () => {
    setRecordSeconds(0);
    setHasVoiceClip(false);
    setIsRecording(true);
    timerRef.current = window.setInterval(() => {
      setRecordSeconds((s) => s + 1);
    }, 1000);
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const recorder = new MediaRecorder(stream);
        recorder.onstop = () => {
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
    setHasVoiceClip(true);
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
  };

  const openBookForm = (presetType?: AppointmentType) => {
    if (presetType) setSelectedType(presetType);
    setPreferredDate(addDaysLocalIso(new Date(), 2));
    setDateWindowOffset(0);
    setNotes("");
    setVoiceTopic("");
    setHasVoiceClip(false);
    setRecordSeconds(0);
    setMode("book");
  };

  const handleSubmitRequest = () => {
    const location = `${linkedDoctor.clinicName}, ${woman.village}`;
    const combinedNotes = [notes.trim(), voiceTopic].filter(Boolean).join(" · ");
    const newAppt: Appointment = {
      id: `appt_${Date.now()}`,
      patientId: woman.id,
      doctorId: linkedDoctor.id,
      ashaId: woman.linkedAshaId,
      date: preferredDate,
      time: preferredTime,
      type: selectedType,
      location,
      status: "upcoming",
      notes: combinedNotes,
      reminderSent: false,
      confirmationStatus: "awaiting_confirmation",
      voiceNoteLabel: hasVoiceClip
        ? voiceTopic || "Voice note attached"
        : undefined,
      voiceNoteDurationSec: hasVoiceClip ? Math.max(2, recordSeconds) : undefined,
      synced: isOnline,
      updatedAt: new Date().toISOString(),
    };

    onBookAppointment(newAppt);
    setMode("home");

    if (!isOnline) {
      setSubmitBanner({
        kind: "offline",
        message:
          language === "hi"
            ? "फ़ोन में सहेजा गया — इंटरनेट आने पर अपने आप डॉक्टर के पास भेजा जाएगा।"
            : language === "kn"
              ? "ಸ್ಥಳೀಯವಾಗಿ ಉಳಿಸಲಾಗಿದೆ — ಆನ್‌ಲೈನ್ ಆದಾಗ ಕಳುಹಿಸಲಾಗುತ್ತದೆ."
              : "Saved, will send when online.",
      });
    } else {
      setSubmitBanner({
        kind: "awaiting",
        message:
          language === "hi"
            ? `${linkedDoctor.name} को अनुरोध भेजा गया — पुष्टि की प्रतीक्षा है।`
            : language === "kn"
              ? `${linkedDoctor.name} ಅವರಿಗೆ ವಿನಂತಿ ಕಳುಹಿಸಲಾಗಿದೆ — ದೃಢೀಕರಣ ಬಾಕಿ ಇದೆ.`
              : `Request sent to ${linkedDoctor.name} — awaiting confirmation.`,
      });
    }
  };

  const handleConfirmDemoClinic = (appt: Appointment) => {
    const todayObj = new Date(`${todayIso}T00:00:00`);
    const tomorrowIso = addDaysLocalIso(todayObj, 1);
    const shouldSendReminderNow =
      appt.date === todayIso || appt.date === tomorrowIso;

    onUpdateAppointment({
      ...appt,
      status: "upcoming",
      confirmationStatus: "confirmed",
      reminderSent: shouldSendReminderNow,
      synced: isOnline,
      updatedAt: new Date().toISOString(),
    });

    setSubmitBanner({
      kind: "confirmed",
      message:
        language === "hi"
          ? `${linkedDoctor.name} से भेंट पक्की हो गई! याद दिलाने की सूचना सेट हो गई है।`
          : language === "kn"
            ? `${linkedDoctor.name} ಅವರೊಂದಿಗೆ ಭೇಟಿ ದೃಢಪಟ್ಟಿದೆ! ನೆನಪು ಸಿದ್ಧವಾಗಿದೆ.`
            : `Confirmed with ${linkedDoctor.name}! Status is Upcoming and your reminder is scheduled.`,
    });
  };

  const nextApptDoctor = nextAppointment
    ? resolveDoctorForId(nextAppointment.doctorId, doctors)
    : linkedDoctor;
  const nextApptMeta = nextAppointment
    ? getAppointmentTypeMeta(nextAppointment.type)
    : null;

  const listenSummary = nextAppointment
    ? `Your next doctor appointment is ${nextApptMeta?.label.en} with ${nextApptDoctor.name} on ${formatReadableDate(nextAppointment.date, language)} at ${nextAppointment.time}, at ${nextAppointment.location}. ${
        missedList.length > 0
          ? "You also have a missed visit that you can reschedule with your ASHA."
          : ""
      }`
    : `You have no upcoming doctor appointments right now. Tap Book Appointment to request a visit with ${linkedDoctor.name}.`;

  // ============================================================================
  // BOOK / REQUEST APPOINTMENT VIEW
  // ============================================================================
  if (mode === "book") {
    return (
      <div className="space-y-6 pb-10">
        <div className="mhc-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={() => setMode("home")}
              aria-label="Back to appointments"
              className="min-h-[44px] min-w-[44px] rounded-xl bg-[#F7F3EE] border border-[#DDD5C8] flex items-center justify-center text-[var(--mhc-ink)] hover:border-[#0F766E] shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <p className="text-xs font-bold text-[#0F766E]">
                {linkedDoctor.name} · {linkedDoctor.clinicName}
              </p>
              <h1 className="text-2xl md:text-3xl font-bold text-[var(--mhc-ink)]">
                {language === "hi"
                  ? "डॉक्टर से मिलने का समय मांगें"
                  : language === "kn"
                    ? "ವೈದ್ಯರ ಭೇಟಿ ಬುಕ್ ಮಾಡಿ"
                    : "Book Doctor Appointment"}
              </h1>
            </div>
          </div>

          <SpeakButton
            text={`Tap the visit type, pick a date, and tap Send Request to ${linkedDoctor.name}.`}
            language={language}
          />
        </div>

        {/* Step 1: Icon-based Visit Type Chips */}
        <section className="mhc-card p-5 sm:p-6 space-y-4">
          <h2 className="text-lg sm:text-xl font-bold text-[var(--mhc-ink)]">
            {language === "hi"
              ? "1. किस तरह की जाँच के लिए जाना है?"
              : language === "kn"
                ? "1. ಯಾವ ತಪಾಸಣೆಗೆ ಭೇಟಿ ನೀಡಬೇಕು?"
                : "1. What kind of visit do you need?"}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {APPOINTMENT_TYPE_LIST.map((item) => {
              const active = selectedType === item.type;
              return (
                <button
                  key={item.type}
                  type="button"
                  onClick={() => setSelectedType(item.type)}
                  className={`min-h-[76px] p-4 rounded-2xl border flex items-center gap-3.5 text-left transition-colors cursor-pointer ${
                    active
                      ? "bg-[#F0FDFA] border-[#0F766E] ring-2 ring-[#0F766E]/25"
                      : "bg-[#F7F3EE] border-[#E6DFD5] hover:border-[#0F766E]"
                  }`}
                >
                  <span className="text-3xl leading-none shrink-0" aria-hidden="true">
                    {item.emoji}
                  </span>
                  <div className="min-w-0">
                    <div className="font-bold text-base text-[var(--mhc-ink)]">
                      {item.label[language]}
                    </div>
                    <div className="text-xs text-[var(--mhc-ink-secondary)] mt-0.5">
                      {item.shortDesc[language]}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Step 2: Large, Easy-to-Tap Calendar Date Picker */}
        <section className="mhc-card p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-[var(--mhc-ink)]">
                {language === "hi"
                  ? "2. अपनी पसंद की तारीख चुनें"
                  : language === "kn"
                    ? "2. ನಿಮಗೆ ಸೂಕ್ತವಾದ ದಿನಾಂಕ ಆರಿಸಿ"
                    : "2. Pick a preferred date"}
              </h2>
              <p className="text-sm text-[var(--mhc-ink-secondary)] mt-0.5">
                {formatReadableDate(preferredDate, language)}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={dateWindowOffset === 0}
                onClick={() => setDateWindowOffset((w) => Math.max(0, w - 1))}
                className="min-h-[48px] px-3.5 py-2 rounded-xl bg-[#F7F3EE] border border-[#DDD5C8] text-xs font-bold text-[var(--mhc-ink)] disabled:opacity-45 inline-flex items-center gap-1 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>{language === "hi" ? "पहले" : language === "kn" ? "ಹಿಂದಿನ" : "Earlier"}</span>
              </button>
              <button
                type="button"
                onClick={() => setDateWindowOffset((w) => w + 1)}
                className="min-h-[48px] px-3.5 py-2 rounded-xl bg-[#F7F3EE] border border-[#DDD5C8] text-xs font-bold text-[var(--mhc-ink)] inline-flex items-center gap-1 cursor-pointer"
              >
                <span>{language === "hi" ? "आगे के दिन" : language === "kn" ? "ಮುಂದಿನ ದಿನ" : "More Dates"}</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Quick-tap shortcuts */}
          <div className="flex flex-wrap gap-2">
            {[
              { days: 1, en: "Tomorrow", hi: "कल", kn: "ನಾಳೆ" },
              { days: 3, en: "In 3 Days", hi: "3 दिन बाद", kn: "3 ದಿನದಲ್ಲಿ" },
              { days: 7, en: "Next Week", hi: "अगले सप्ताह", kn: "ಮುಂದಿನ ವಾರ" },
              { days: 14, en: "In 2 Weeks", hi: "2 सप्ताह बाद", kn: "2 ವಾರದಲ್ಲಿ" },
            ].map((q) => {
              const targetIso = addDaysLocalIso(todayDate, q.days);
              const active = preferredDate === targetIso;
              return (
                <button
                  key={q.days}
                  type="button"
                  onClick={() => {
                    setPreferredDate(targetIso);
                    setDateWindowOffset(Math.floor((q.days - 1) / 6));
                  }}
                  className={`min-h-[44px] px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                    active
                      ? "bg-[#0F766E] text-white border-[#0F766E]"
                      : "bg-[#F7F3EE] text-[var(--mhc-ink)] border-[#DDD5C8] hover:border-[#0F766E]"
                  }`}
                >
                  {q[language]} · {formatShortCalendarDate(targetIso)}
                </button>
              );
            })}
          </div>

          {/* Roomy 2-col / 3-col Large Date Cards (easy to tap on low-end phones) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {largeDateCards.map((card) => {
              const active = preferredDate === card.iso;
              return (
                <button
                  key={card.iso}
                  type="button"
                  onClick={() => setPreferredDate(card.iso)}
                  aria-pressed={active}
                  className={`min-h-[84px] p-4 rounded-2xl border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    active
                      ? "bg-[#0F766E] text-white border-[#0F766E] shadow-sm"
                      : "bg-[#F7F3EE] text-[var(--mhc-ink)] border-[#E2DAD0] hover:border-[#0F766E]"
                  }`}
                >
                  <div>
                    <div
                      className={`text-xs font-bold uppercase ${
                        active ? "text-[#CCFBF1]" : "text-[var(--mhc-ink-secondary)]"
                      }`}
                    >
                      {card.weekday} · {card.monthName}
                    </div>
                    <div className="text-2xl font-bold tabular-nums leading-tight mt-0.5">
                      {card.dayNum}
                    </div>
                  </div>

                  <div className="text-right">
                    <span
                      className={`text-xs font-semibold ${
                        active ? "text-white" : "text-[#0F766E]"
                      }`}
                    >
                      {card.hasExisting
                        ? language === "hi"
                          ? "पहले से तय"
                          : language === "kn"
                            ? "ಈಗಾಗಲೇ ಇದೆ"
                            : "Has visit"
                        : active
                          ? "✓"
                          : language === "hi"
                            ? "चुनें"
                            : language === "kn"
                              ? "ಆಯ್ಕೆ"
                              : "Select"}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Preferred Time Chips */}
          <div className="pt-2 space-y-2.5">
            <div className="text-sm font-semibold text-[var(--mhc-ink-secondary)]">
              {language === "hi"
                ? "सुविधाजनक समय चुनें"
                : language === "kn"
                  ? "ಸೂಕ್ತ ಸಮಯ ಆರಿಸಿ"
                  : "Preferred clinic time"}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {TIME_SLOTS.map((slot) => {
                const active = preferredTime === slot.time;
                return (
                  <button
                    key={slot.time}
                    type="button"
                    onClick={() => setPreferredTime(slot.time)}
                    className={`min-h-[56px] p-3 rounded-xl border flex items-center gap-2.5 text-left cursor-pointer ${
                      active
                        ? "bg-[#F0FDFA] border-[#0F766E] text-[#0F766E] font-bold"
                        : "bg-[#F7F3EE] border-[#E2DAD0] text-[var(--mhc-ink)]"
                    }`}
                  >
                    <span className="text-2xl shrink-0" aria-hidden="true">
                      {slot.emoji}
                    </span>
                    <div>
                      <div className="text-sm font-bold tabular-nums">{slot.time}</div>
                      <div className="text-xs text-[var(--mhc-ink-secondary)]">
                        {slot.label[language]}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Step 3: Voice Note or Optional Note */}
        <section className="mhc-card p-5 sm:p-6 space-y-4">
          <h2 className="text-lg sm:text-xl font-bold text-[var(--mhc-ink)]">
            {language === "hi"
              ? "3. कुछ बताना चाहेंगी? (वैकल्पिक — बोलें या चुनें)"
              : language === "kn"
                ? "3. ಏನಾದರೂ ಹೇಳಬೇಕೇ? (ಐಚ್ಛಿಕ — ಧ್ವನಿ ಅಥವಾ ಟಿಪ್ಪಣಿ)"
                : "3. Add a voice note or short note (Optional)"}
          </h2>

          {/* Quick Topic Chips */}
          <div className="flex flex-wrap gap-2">
            {VOICE_TOPICS.map((topic) => {
              const label = topic.label[language];
              const active = voiceTopic === label;
              return (
                <button
                  key={topic.label.en}
                  type="button"
                  onClick={() => setVoiceTopic((prev) => (prev === label ? "" : label))}
                  className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-sm font-medium inline-flex items-center gap-2 cursor-pointer ${
                    active
                      ? "bg-[#F0FDFA] border-[#0F766E] text-[#0F766E]"
                      : "bg-[#F7F3EE] border-[#E2DAD0] text-[var(--mhc-ink)]"
                  }`}
                >
                  <span aria-hidden="true">{topic.emoji}</span>
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {/* Voice Note Recorder + Optional Text Note */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
            <div className="p-4 rounded-2xl bg-[#F7F3EE] border border-[#E6DFD5] flex items-center gap-4">
              {!isRecording ? (
                <button
                  type="button"
                  onClick={handleStartRecording}
                  aria-label="Record voice note"
                  className="w-16 h-16 rounded-full bg-[#0F766E] hover:bg-[#115E59] text-white flex items-center justify-center shrink-0 shadow-sm cursor-pointer"
                >
                  <Mic className="w-7 h-7" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleStopRecording}
                  aria-label="Stop recording voice note"
                  className="w-16 h-16 rounded-full bg-[#BE123C] text-white flex items-center justify-center shrink-0 shadow-sm cursor-pointer"
                >
                  <Square className="w-6 h-6 fill-current" />
                </button>
              )}

              <div>
                <div className="font-bold text-sm text-[var(--mhc-ink)]">
                  {isRecording
                    ? `Recording... ${recordSeconds}s`
                    : hasVoiceClip
                      ? `Voice note recorded (${Math.max(2, recordSeconds)}s) ✓`
                      : language === "hi"
                        ? "आवाज़ में संदेश रिकॉर्ड करें"
                        : language === "kn"
                          ? "ಧ್ವನಿ ಟಿಪ್ಪಣಿ ರೆಕಾರ್ಡ್ ಮಾಡಿ"
                          : "Tap mic for voice note"}
                </div>
                <p className="text-xs text-[var(--mhc-ink-secondary)] mt-0.5">
                  {language === "hi"
                    ? "लिखने की जगह बोलकर डॉक्टर और आशा दीदी को बताएं।"
                    : language === "kn"
                      ? "ಟೈಪ್ ಮಾಡುವ ಬದಲು ಮಾತನಾಡಿ ತಿಳಿಸಿ."
                      : "Skip typing — speak what you want the clinic to know."}
                </p>
              </div>
            </div>

            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={
                language === "hi"
                  ? "यदि कुछ लिखना हो तो यहाँ लिखें (वैकल्पिक)..."
                  : language === "kn"
                    ? "ಬರೆಯಬೇಕಾದರೆ ಇಲ್ಲಿ ಬರೆಯಿರಿ (ಐಚ್ಛಿಕ)..."
                    : "Optional note for doctor or ASHA..."
              }
              className="w-full p-3.5 rounded-2xl bg-[#F7F3EE] border border-[#E2DAD0] text-sm text-[var(--mhc-ink)] resize-none"
            />
          </div>
        </section>

        {/* Submit CTA */}
        <div className="space-y-3">
          {!isOnline && (
            <div className="p-3.5 rounded-2xl bg-[#FEF3C7] border border-[#FDE68A] flex items-center gap-2.5 text-sm font-semibold text-[#B45309]">
              <CloudOff className="w-5 h-5 shrink-0" />
              <span>
                {language === "hi"
                  ? "आप अभी ऑफ़लाइन हैं — अनुरोध फ़ोन में सहेजा जाएगा और नेटवर्क आने पर भेजा जाएगा।"
                  : language === "kn"
                    ? "ನೀವು ಆಫ್‌ಲೈನ್‌ನಲ್ಲಿದ್ದೀರಿ — ವಿನಂತಿಯನ್ನು ಫೋನ್‌ನಲ್ಲಿ ಉಳಿಸಲಾಗುತ್ತದೆ."
                    : "You are offline — request will be saved locally and sent automatically when online."}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={handleSubmitRequest}
            className="w-full min-h-[56px] px-6 py-4 rounded-2xl bg-[#0F766E] hover:bg-[#115E59] text-white text-lg font-bold flex items-center justify-center gap-2.5 cursor-pointer transition-colors"
          >
            <Send className="w-5 h-5 shrink-0" />
            <span>
              {isOnline
                ? language === "hi"
                  ? `${linkedDoctor.name} को अनुरोध भेजें`
                  : language === "kn"
                    ? `${linkedDoctor.name} ಅವರಿಗೆ ವಿನಂತಿ ಕಳುಹಿಸಿ`
                    : `Send Request to ${linkedDoctor.name}`
                : language === "hi"
                  ? "ऑफ़लाइन सहेजें"
                  : language === "kn"
                    ? "ಆಫ್‌ಲೈನ್ ಉಳಿಸಿ"
                    : "Save Request Offline"}
            </span>
          </button>
        </div>
      </div>
    );
  }

  // ============================================================================
  // APPOINTMENTS HOME VIEW
  // ============================================================================
  return (
    <div className="space-y-6 pb-24">
      {/* Header Card with Listen + Offline Sync Badge */}
      <section className="mhc-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            {isOnline && pendingSyncCount === 0 ? (
              <span className="inline-flex items-center gap-1.5 text-[#0F766E]">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  {language === "hi"
                    ? "सहेजा गया · सिंक हो गया"
                    : language === "kn"
                      ? "ಉಳಿಸಲಾಗಿದೆ · ಸಿಂಕ್ ಆಗಿದೆ"
                      : "Saved · Synced"}
                </span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-[#B45309]">
                <CloudOff className="w-4 h-4 shrink-0" />
                <span>
                  {language === "hi"
                    ? "फ़ोन में सहेजा गया · ऑनलाइन होने पर भेजा जाएगा"
                    : language === "kn"
                      ? "ಸ್ಥಳೀಯವಾಗಿ ಉಳಿಸಲಾಗಿದೆ · ಆನ್‌ಲೈನ್ ಆದಾಗ ಕಳುಹಿಸಲಾಗುತ್ತದೆ"
                      : "Saved locally · Will send when online"}
                </span>
              </span>
            )}
            <span aria-hidden="true" className="text-[var(--mhc-ink-muted)]">
              ·
            </span>
            <span className="inline-flex items-center gap-1 text-[var(--mhc-ink-secondary)]">
              <Cloud className="w-3.5 h-3.5 shrink-0" />
              {linkedDoctor.name}
            </span>
          </div>

          <h1 className="text-2xl md:text-3xl font-bold text-[var(--mhc-ink)]">
            {language === "hi"
              ? "डॉक्टर से भेंट (अस्पताल)"
              : language === "kn"
                ? "ವೈದ್ಯರ ಭೇಟಿಗಳು"
                : "Doctor Appointments"}
          </h1>
          <p className="text-sm sm:text-base text-[var(--mhc-ink-secondary)]">
            {asha.name
              ? language === "hi"
                ? `${linkedDoctor.clinicName} और आशा दीदी ${asha.name} से जुड़ी हुई जानकारी।`
                : language === "kn"
                  ? `${linkedDoctor.clinicName} ಮತ್ತು ಆಶಾ ${asha.name} ಅವರೊಂದಿಗೆ ಸಂಪರ್ಕದಲ್ಲಿದೆ.`
                  : `Connected with ${linkedDoctor.clinicName} & ASHA ${asha.name}.`
              : language === "hi"
                ? `${linkedDoctor.clinicName} से जुड़ी हुई जानकारी।`
                : language === "kn"
                  ? `${linkedDoctor.clinicName} ನೊಂದಿಗೆ ಸಂಪರ್ಕದಲ್ಲಿದೆ.`
                  : `Connected with ${linkedDoctor.clinicName}.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <SpeakButton text={listenSummary} language={language} />
          <button
            type="button"
            onClick={() => openBookForm()}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <CalendarPlus className="w-4 h-4 shrink-0" />
            <span>
              {language === "hi"
                ? "नई भेंट बुक करें"
                : language === "kn"
                  ? "ಹೊಸ ಭೇಟಿ ಬುಕ್ ಮಾಡಿ"
                  : "Book Visit"}
            </span>
          </button>
        </div>
      </section>

      {/* Submission / Confirmation Feedback Banner */}
      {submitBanner && (
        <div
          role="status"
          className={`p-4 rounded-2xl border flex items-center gap-3 text-sm font-semibold ${
            submitBanner.kind === "confirmed"
              ? "bg-[#DCFCE7] border-[#BBF7D0] text-[#15803D]"
              : "bg-[#FEF3C7] border-[#FDE68A] text-[#B45309]"
          }`}
        >
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>{submitBanner.message}</span>
        </div>
      )}

      {/* Gentle Missed Appointment Follow-Up Alert */}
      {missedList.length > 0 && (
        <section className="p-5 rounded-2xl bg-[#FEF3C7] border border-[#F59E0B] flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-bold uppercase tracking-wide text-[#B45309]">
              {language === "hi"
                ? "छूटी हुई भेंट"
                : language === "kn"
                  ? "ತಪ್ಪಿದ ಭೇಟಿ"
                  : "Missed Appointment"}
            </div>
            <p className="text-base font-bold text-[var(--mhc-ink)]">
              {language === "hi"
                ? "लगता है यह जाँच छूट गई है — नया समय तय करने के लिए अपनी आशा दीदी को बताएं।"
                : language === "kn"
                  ? "ನೀವು ಈ ಭೇಟಿಯನ್ನು ತಪ್ಪಿಸಿಕೊಂಡಿರಬಹುದು — ಹೊಸ ದಿನಾಂಕಕ್ಕೆ ಆಶಾ ಅವರಿಗೆ ತಿಳಿಸಿ."
                  : "Looks like you may have missed this — let your ASHA know if you need to reschedule."}
            </p>
            <p className="text-sm text-[var(--mhc-ink-secondary)]">
              {getAppointmentTypeMeta(missedList[0].type).emoji}{" "}
              {getAppointmentTypeMeta(missedList[0].type).label[language]} ·{" "}
              {formatReadableDate(missedList[0].date, language)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => openBookForm(missedList[0].type)}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0F766E] text-white text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4 shrink-0" />
              <span>
                {language === "hi"
                  ? "फिर से समय लें"
                  : language === "kn"
                    ? "ಮತ್ತೆ ಬುಕ್ ಮಾಡಿ"
                    : "Reschedule"}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate("asha")}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-[#D1CBC0] text-sm font-bold text-[var(--mhc-ink)] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <PhoneCall className="w-4 h-4 text-[#0F766E] shrink-0" />
              <span>
                {language === "hi"
                  ? "आशा दीदी को बताएं"
                  : language === "kn"
                    ? "ಆಶಾ ಅವರಿಗೆ ತಿಳಿಸಿ"
                    : `Tell ${asha.name || "ASHA"}`}
              </span>
            </button>
          </div>
        </section>
      )}

      {/* Pinned Top Card: Next Appointment */}
      <section className="mhc-card p-6 md:p-7 bg-[#F7F3EE] border-[#E6DFD5] space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wide text-[#0F766E]">
            {language === "hi"
              ? "अगली डॉक्टर भेंट"
              : language === "kn"
                ? "ಮುಂದಿನ ವೈದ್ಯರ ಭೇಟಿ"
                : "Next Appointment"}
          </span>

          {nextAppointment && (
            <span
              className={`px-3 py-1 rounded-full border text-xs font-bold ${
                getStatusBadgeStyle(
                  nextAppointment.status,
                  nextAppointment.confirmationStatus
                ).bg
              } ${
                getStatusBadgeStyle(
                  nextAppointment.status,
                  nextAppointment.confirmationStatus
                ).border
              } ${
                getStatusBadgeStyle(
                  nextAppointment.status,
                  nextAppointment.confirmationStatus
                ).text
              }`}
            >
              {
                getStatusBadgeStyle(
                  nextAppointment.status,
                  nextAppointment.confirmationStatus
                ).label[language]
              }
            </span>
          )}
        </div>

        {nextAppointment && nextApptMeta ? (
          <>
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div className="space-y-2.5">
                <div className="text-2xl md:text-3xl font-bold text-[var(--mhc-ink)] font-display tabular-nums">
                  {formatReadableDate(nextAppointment.date, language)} ·{" "}
                  <span className="text-[#0F766E]">{nextAppointment.time}</span>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-base font-bold text-[var(--mhc-ink)]">
                  <span className="text-2xl" aria-hidden="true">
                    {nextApptMeta.emoji}
                  </span>
                  <span>{nextApptMeta.label[language]}</span>
                  <span aria-hidden="true" className="text-[var(--mhc-ink-muted)]">
                    ·
                  </span>
                  <span className="text-[#0F766E]">{nextApptDoctor.name}</span>
                </div>

                <div className="flex items-start gap-2 text-sm sm:text-base text-[var(--mhc-ink-secondary)]">
                  <MapPin className="w-4 h-4 text-[#0F766E] shrink-0 mt-1" />
                  <span>{nextAppointment.location}</span>
                </div>

                {nextAppointment.notes && (
                  <p className="text-sm text-[var(--mhc-ink-secondary)]">
                    📝 {nextAppointment.notes}
                  </p>
                )}

                {nextAppointment.synced === false && (
                  <p className="text-xs font-bold text-[#B45309]">
                    {language === "hi"
                      ? "ऑफ़लाइन सहेजा गया — ऑनलाइन होने पर भेजा जाएगा"
                      : language === "kn"
                        ? "ಆಫ್‌ಲೈನ್ ಉಳಿಸಲಾಗಿದೆ — ಆನ್‌ಲೈನ್ ಆದಾಗ ಕಳುಹಿಸಲಾಗುತ್ತದೆ"
                        : "Saved, will send when online"}
                  </p>
                )}
              </div>

              {/* Quick Action Buttons: Get Directions & Call Clinic */}
              <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0">
                <a
                  href={buildDirectionsUrl(nextAppointment.location)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[52px] px-5 py-3 rounded-2xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap transition-colors"
                >
                  <Navigation className="w-4 h-4 shrink-0" />
                  <span>
                    {language === "hi"
                      ? "रास्ता देखें"
                      : language === "kn"
                        ? "ದಾರಿ ನೋಡಿ"
                        : "Get Directions"}
                  </span>
                </a>

                <a
                  href={`tel:${nextApptDoctor.phone.replace(/\s+/g, "")}`}
                  className="min-h-[52px] px-5 py-3 rounded-2xl bg-white hover:bg-[#FAF9F6] border border-[#D1CBC0] text-[var(--mhc-ink)] text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap transition-colors"
                >
                  <PhoneCall className="w-4 h-4 text-[#0F766E] shrink-0" />
                  <span>
                    {language === "hi"
                      ? "अस्पताल को कॉल करें"
                      : language === "kn"
                        ? "ಕ್ಲಿನಿಕ್‌ಗೆ ಕರೆ ಮಾಡಿ"
                        : "Call Clinic"}
                  </span>
                </a>
              </div>
            </div>

            {nextAppointment.confirmationStatus === "awaiting_confirmation" && (
              <div className="p-4 rounded-2xl bg-[#FEF3C7] border border-[#FDE68A] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span className="text-sm font-semibold text-[#B45309]">
                  {language === "hi"
                    ? `${nextApptDoctor.name} को अनुरोध भेजा गया — पुष्टि की प्रतीक्षा है।`
                    : language === "kn"
                      ? `${nextApptDoctor.name} ಅವರಿಗೆ ವಿನಂತಿ ಕಳುಹಿಸಲಾಗಿದೆ — ದೃಢೀಕರಣ ಬಾಕಿ.`
                      : `Request sent to ${nextApptDoctor.name} — awaiting confirmation`}
                </span>
                <button
                  type="button"
                  onClick={() => handleConfirmDemoClinic(nextAppointment)}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-white border border-[#F59E0B] text-xs font-bold text-[#B45309] hover:bg-[#FFFBEB] whitespace-nowrap cursor-pointer"
                >
                  {language === "hi"
                    ? "पुष्टि सिमुलेट करें"
                    : language === "kn"
                      ? "ದೃಢೀಕರಣ ಪರೀಕ್ಷಿಸಿ"
                      : "Confirm as Clinic"}
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-lg font-bold text-[var(--mhc-ink)]">
                {language === "hi"
                  ? "कोई आगामी डॉक्टर भेंट तय नहीं है"
                  : language === "kn"
                    ? "ಯಾವುದೇ ಮುಂದಿನ ಭೇಟಿ ನಿಗದಿಯಾಗಿಲ್ಲ"
                    : "No upcoming doctor visits scheduled"}
              </div>
              <p className="text-sm text-[var(--mhc-ink-secondary)] mt-0.5">
                {language === "hi"
                  ? `नीचे "+ नई भेंट बुक करें" बटन दबाकर ${linkedDoctor.name} से समय मांगें।`
                  : language === "kn"
                    ? `ಕೆಳಗಿನ "+ ಹೊಸ ಭೇಟಿ ಬುಕ್ ಮಾಡಿ" ಬಟನ್ ಒತ್ತಿ ${linkedDoctor.name} ಅವರ ಸಮಯ ಪಡೆಯಿರಿ.`
                    : `Tap "+ Book Appointment" to request a visit with ${linkedDoctor.name}.`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => openBookForm()}
              className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[#0F766E] text-white text-sm font-bold inline-flex items-center gap-2 shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>
                {language === "hi"
                  ? "भेंट बुक करें"
                  : language === "kn"
                    ? "ಭೇಟಿ ಬುಕ್ ಮಾಡಿ"
                    : "Book Appointment"}
              </span>
            </button>
          </div>
        )}
      </section>

      {/* Upcoming Appointments List (Chronological) */}
      <section className="mhc-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xl font-bold text-[var(--mhc-ink)] flex items-center gap-2">
            <Calendar className="w-5 h-5 text-[#0F766E] shrink-0" />
            <span>
              {language === "hi"
                ? `आगामी भेंट (${upcomingList.length})`
                : language === "kn"
                  ? `ಮುಂದಿನ ಭೇಟಿಗಳು (${upcomingList.length})`
                  : `Upcoming Visits (${upcomingList.length})`}
            </span>
          </h2>
        </div>

        {upcomingList.length === 0 ? (
          <p className="text-sm text-[var(--mhc-ink-secondary)]">
            {language === "hi"
              ? "अभी कोई आगामी भेंट दर्ज नहीं है।"
              : language === "kn"
                ? "ಈಗ ಯಾವುದೇ ಮುಂದಿನ ಭೇಟಿಗಳಿಲ್ಲ."
                : "No upcoming visits yet."}
          </p>
        ) : (
          <div className="space-y-3">
            {upcomingList.map((appt) => {
              const typeMeta = getAppointmentTypeMeta(appt.type);
              const badge = getStatusBadgeStyle(appt.status, appt.confirmationStatus);
              const doc = resolveDoctorForId(appt.doctorId, doctors);

              return (
                <div
                  key={appt.id}
                  className="p-4 rounded-2xl bg-[#F7F3EE] border border-[#E6DFD5] flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <span className="text-3xl leading-none shrink-0 mt-0.5" aria-hidden="true">
                      {typeMeta.emoji}
                    </span>
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-base text-[var(--mhc-ink)]">
                          {typeMeta.label[language]}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full border text-xs font-bold ${badge.bg} ${badge.border} ${badge.text}`}
                        >
                          {badge.label[language]}
                        </span>
                        {appt.synced === false && (
                          <span className="text-xs font-bold text-[#B45309]">
                            · Saved, will send when online
                          </span>
                        )}
                      </div>

                      <div className="text-sm font-semibold text-[#0F766E] tabular-nums flex flex-wrap items-center gap-2">
                        <span>{formatReadableDate(appt.date, language)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 shrink-0" />
                          {appt.time}
                        </span>
                      </div>

                      <div className="text-xs sm:text-sm text-[var(--mhc-ink-secondary)]">
                        {doc.name} · {appt.location}
                      </div>

                      {(appt.notes || appt.voiceNoteLabel) && (
                        <div className="text-xs text-[var(--mhc-ink-secondary)]">
                          {appt.voiceNoteLabel ? `🎙️ ${appt.voiceNoteLabel} ` : ""}
                          {appt.notes ? `📝 ${appt.notes}` : ""}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {appt.confirmationStatus === "awaiting_confirmation" && (
                      <button
                        type="button"
                        onClick={() => handleConfirmDemoClinic(appt)}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#FEF3C7] border border-[#F59E0B] text-xs font-bold text-[#B45309] cursor-pointer"
                      >
                        Confirm (Demo)
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateAppointment({
                          ...appt,
                          status: "completed",
                          synced: isOnline,
                          updatedAt: new Date().toISOString(),
                        })
                      }
                      className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#BBF7D0] text-xs font-bold text-[#15803D] hover:bg-[#DCFCE7]/50 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>
                        {language === "hi"
                          ? "पूरी हुई"
                          : language === "kn"
                            ? "ಮುಗಿದಿದೆ"
                            : "Mark Done"}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateAppointment({
                          ...appt,
                          status: "cancelled",
                          synced: isOnline,
                          updatedAt: new Date().toISOString(),
                        })
                      }
                      className="min-h-[44px] px-3 py-2 rounded-xl bg-white border border-[#D1CBC0] text-xs font-semibold text-[var(--mhc-ink-secondary)] hover:bg-[#EFECE5] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <XCircle className="w-4 h-4 shrink-0" />
                      <span>
                        {language === "hi" ? "रद्द" : language === "kn" ? "ರದ್ದು" : "Cancel"}
                      </span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Past & History List (Collapsed by default) */}
      <section className="mhc-card p-5 sm:p-6 space-y-4">
        <button
          type="button"
          onClick={() => setHistoryOpen((prev) => !prev)}
          aria-expanded={historyOpen}
          className="w-full min-h-[48px] flex items-center justify-between gap-3 text-left cursor-pointer"
        >
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-[var(--mhc-ink)]">
              {language === "hi"
                ? `पिछली और छूटी भेंट (${pastHistoryList.length})`
                : language === "kn"
                  ? `ಹಿಂದಿನ ಮತ್ತು ತಪ್ಪಿದ ಭೇಟಿಗಳು (${pastHistoryList.length})`
                  : `Past & History (${pastHistoryList.length})`}
            </h2>
            <p className="text-xs text-[var(--mhc-ink-secondary)] mt-0.5">
              {language === "hi"
                ? "पूरी हुई, छूटी या रद्द की गई जाँच देखने के लिए टैप करें"
                : language === "kn"
                  ? "ಹಿಂದಿನ ಭೇಟಿಗಳನ್ನು ನೋಡಲು ಟ್ಯಾಪ್ ಮಾಡಿ"
                  : "Tap to view completed, missed, or cancelled visits"}
            </p>
          </div>
          {historyOpen ? (
            <ChevronUp className="w-5 h-5 text-[#0F766E] shrink-0" />
          ) : (
            <ChevronDown className="w-5 h-5 text-[#0F766E] shrink-0" />
          )}
        </button>

        {historyOpen && (
          <div className="space-y-3 pt-2 border-t border-[var(--mhc-border)]">
            {pastHistoryList.length === 0 ? (
              <p className="text-sm text-[var(--mhc-ink-secondary)]">
                {language === "hi"
                  ? "कोई पुरानी भेंट नहीं है।"
                  : language === "kn"
                    ? "ಯಾವುದೇ ಹಿಂದಿನ ಭೇಟಿಗಳಿಲ್ಲ."
                    : "No past visits recorded yet."}
              </p>
            ) : (
              pastHistoryList.map((appt) => {
                const typeMeta = getAppointmentTypeMeta(appt.type);
                const badge = getStatusBadgeStyle(appt.status, appt.confirmationStatus);
                const doc = resolveDoctorForId(appt.doctorId, doctors);

                return (
                  <div
                    key={appt.id}
                    className="p-4 rounded-2xl bg-[#F7F3EE] border border-[#E6DFD5] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3">
                      <span className="text-2xl leading-none shrink-0 mt-0.5" aria-hidden="true">
                        {typeMeta.emoji}
                      </span>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-sm sm:text-base text-[var(--mhc-ink)]">
                            {typeMeta.label[language]}
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full border text-xs font-bold ${badge.bg} ${badge.border} ${badge.text}`}
                          >
                            {badge.label[language]}
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-[var(--mhc-ink-secondary)] mt-0.5 tabular-nums">
                          {formatReadableDate(appt.date, language)} · {appt.time} · {doc.name}
                        </div>
                        {appt.notes && (
                          <p className="text-xs text-[var(--mhc-ink-secondary)] mt-1">
                            {appt.notes}
                          </p>
                        )}
                      </div>
                    </div>

                    {appt.status === "missed" && (
                      <button
                        type="button"
                        onClick={() => openBookForm(appt.type)}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0F766E] text-white text-xs font-bold whitespace-nowrap self-start sm:self-auto cursor-pointer"
                      >
                        {language === "hi"
                          ? "फिर से बुक करें"
                          : language === "kn"
                            ? "ಮತ್ತೆ ಬುಕ್ ಮಾಡಿ"
                            : "Reschedule"}
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </section>

      {/* Floating + Book Appointment Button */}
      <button
        type="button"
        onClick={() => openBookForm()}
        className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-30 min-h-[56px] px-5 py-3.5 rounded-2xl bg-[#0F766E] hover:bg-[#115E59] text-white text-base font-bold shadow-lg inline-flex items-center gap-2 transition-transform active:scale-95 cursor-pointer"
      >
        <Plus className="w-5 h-5 shrink-0" />
        <span>
          {language === "hi"
            ? "+ भेंट बुक करें"
            : language === "kn"
              ? "+ ಭೇಟಿ ಬುಕ್ ಮಾಡಿ"
              : "Book Appointment"}
        </span>
      </button>
    </div>
  );
}
