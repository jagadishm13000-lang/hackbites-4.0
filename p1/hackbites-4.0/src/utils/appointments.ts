import type {
  AppLanguage,
  Appointment,
  AppointmentStatus,
  AppointmentType,
  DoctorProfile,
} from "../types/maternal";
import { getLocalIsoDate } from "./mealPlanner";

export interface AppointmentTypeMeta {
  type: AppointmentType;
  emoji: string;
  label: Record<AppLanguage, string>;
  shortDesc: Record<AppLanguage, string>;
}

export const APPOINTMENT_TYPE_LIST: AppointmentTypeMeta[] = [
  {
    type: "routine checkup",
    emoji: "🩺",
    label: {
      en: "Routine Checkup",
      hi: "नियमित जाँच",
      kn: "ಸಾಮಾನ್ಯ ತಪಾಸಣೆ",
    },
    shortDesc: {
      en: "BP, weight & baby heartbeat",
      hi: "बीपी, वज़न और धड़कन",
      kn: "ಬಿಪಿ, ತೂಕ ಮತ್ತು ಹೃದಯಬಡಿತ",
    },
  },
  {
    type: "ultrasound",
    emoji: "🩻",
    label: {
      en: "Ultrasound Scan",
      hi: "सोनोग्राफी (अल्ट्रासाउंड)",
      kn: "ಸ್ಕ್ಯಾನಿಂಗ್ (ಅಲ್ಟ್ರಾಸೌಂಡ್)",
    },
    shortDesc: {
      en: "Baby growth & position check",
      hi: "शिशु की बढ़त की जाँच",
      kn: "ಮಗುವಿನ ಬೆಳವಣಿಗೆ ಪರೀಕ್ಷೆ",
    },
  },
  {
    type: "vaccination",
    emoji: "💉",
    label: {
      en: "Vaccination",
      hi: "टीकाकरण",
      kn: "ಲಸಿಕೆ",
    },
    shortDesc: {
      en: "TT / maternal protection shot",
      hi: "माँ और शिशु सुरक्षा टीका",
      kn: "ತಾಯಿ ಮತ್ತು ಮಗು ರಕ್ಷಣಾ ಲಸಿಕೆ",
    },
  },
  {
    type: "high-risk follow-up",
    emoji: "💛",
    label: {
      en: "Special Follow-Up",
      hi: "विशेष जाँच",
      kn: "ವಿಶೇಷ ತಪಾಸಣೆ",
    },
    shortDesc: {
      en: "Extra care for BP, sugar or anemia",
      hi: "बीपी, शुगर या खून की विशेष जाँच",
      kn: "ಬಿಪಿ, ಸಕ್ಕರೆ ಅಥವಾ ರಕ್ತಹೀನತೆ ಆರೈಕೆ",
    },
  },
  {
    type: "postpartum visit",
    emoji: "🤱",
    label: {
      en: "Postpartum Visit",
      hi: "प्रसव के बाद जाँच",
      kn: "ಹೆರಿಗೆಯ ನಂತರದ ಭೇಟಿ",
    },
    shortDesc: {
      en: "Mother recovery & baby check",
      hi: "माँ और नन्हे शिशु की जाँच",
      kn: "ತಾಯಿ ಮತ್ತು ಮಗುವಿನ ಆರೋಗ್ಯ ತಪಾಸಣೆ",
    },
  },
];

export function getAppointmentTypeMeta(type: AppointmentType): AppointmentTypeMeta {
  return (
    APPOINTMENT_TYPE_LIST.find((item) => item.type === type) ||
    APPOINTMENT_TYPE_LIST[0]
  );
}

export function getStatusBadgeStyle(
  status: AppointmentStatus,
  confirmationStatus?: Appointment["confirmationStatus"]
): {
  bg: string;
  border: string;
  text: string;
  label: Record<AppLanguage, string>;
} {
  if (status === "upcoming" && confirmationStatus === "awaiting_confirmation") {
    return {
      bg: "bg-[#FEF3C7]",
      border: "border-[#FDE68A]",
      text: "text-[#B45309]",
      label: {
        en: "Awaiting confirmation",
        hi: "पुष्टि की प्रतीक्षा",
        kn: "ದೃಢೀಕರಣ ಬಾಕಿ",
      },
    };
  }
  if (status === "upcoming") {
    return {
      bg: "bg-[#F0FDFA]",
      border: "border-[#99F6E4]",
      text: "text-[#0F766E]",
      label: {
        en: "Upcoming",
        hi: "आगामी भेंट",
        kn: "ಮುಂದಿನ ಭೇಟಿ",
      },
    };
  }
  if (status === "completed") {
    return {
      bg: "bg-[#DCFCE7]",
      border: "border-[#BBF7D0]",
      text: "text-[#15803D]",
      label: {
        en: "Completed",
        hi: "पूरी हुई",
        kn: "ಪೂರ್ಣಗೊಂಡಿದೆ",
      },
    };
  }
  if (status === "missed") {
    return {
      bg: "bg-[#FEF3C7]",
      border: "border-[#F59E0B]",
      text: "text-[#B45309]",
      label: {
        en: "Missed",
        hi: "छूट गई",
        kn: "ತಪ್ಪಿಹೋಗಿದೆ",
      },
    };
  }
  return {
    bg: "bg-[#F3F1EC]",
    border: "border-[#D1CBC0]",
    text: "text-[#4A5954]",
    label: {
      en: "Cancelled",
      hi: "रद्द की गई",
      kn: "ರದ್ದುಗೊಂಡಿದೆ",
    },
  };
}

export function addDaysLocalIso(baseDate: Date, days: number): string {
  const d = new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate() + days
  );
  return getLocalIsoDate(d);
}

/**
 * Auto-flags past "upcoming" appointments as "missed" and sets reminderSent=true
 * for confirmed upcoming appointments happening today or tomorrow.
 */
export function reconcileAppointmentsWithDate(
  appointments: Appointment[],
  todayIso: string
): Appointment[] {
  const todayObj = new Date(`${todayIso}T00:00:00`);
  const tomorrowIso = Number.isNaN(todayObj.getTime())
    ? todayIso
    : addDaysLocalIso(todayObj, 1);

  let changed = false;
  const next = appointments.map((appt) => {
    if (appt.status === "upcoming" && appt.date < todayIso) {
      changed = true;
      return {
        ...appt,
        status: "missed" as const,
      };
    }

    if (
      appt.status === "upcoming" &&
      appt.confirmationStatus !== "awaiting_confirmation" &&
      (appt.date === todayIso || appt.date === tomorrowIso) &&
      !appt.reminderSent
    ) {
      changed = true;
      return {
        ...appt,
        reminderSent: true,
      };
    }

    return appt;
  });

  return changed ? next : appointments;
}

export function getNextUpcomingAppointment(
  appointments: Appointment[],
  patientId: string,
  todayIso: string
): Appointment | undefined {
  return appointments
    .filter(
      (a) =>
        a.patientId === patientId &&
        a.status === "upcoming" &&
        a.date >= todayIso
    )
    .sort((a, b) => a.date.localeCompare(b.date))[0];
}

export function getHomeAppointmentAlerts(
  appointments: Appointment[],
  patientId: string,
  todayIso: string
): {
  dueReminders: Appointment[];
  missedRecent: Appointment[];
} {
  const todayObj = new Date(`${todayIso}T00:00:00`);
  const tomorrowIso = Number.isNaN(todayObj.getTime())
    ? todayIso
    : addDaysLocalIso(todayObj, 1);

  const patientAppts = appointments.filter((a) => a.patientId === patientId);

  const dueReminders = patientAppts
    .filter(
      (a) =>
        a.status === "upcoming" &&
        a.confirmationStatus !== "awaiting_confirmation" &&
        (a.date === todayIso || a.date === tomorrowIso)
    )
    .sort((a, b) => a.date.localeCompare(b.date));

  const missedRecent = patientAppts
    .filter((a) => a.status === "missed")
    .sort((a, b) => b.date.localeCompare(a.date));

  return { dueReminders, missedRecent };
}

export function buildDirectionsUrl(location: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}`;
}

export function resolveDoctorForId(
  doctorId: string,
  doctors: DoctorProfile[]
): DoctorProfile {
  return doctors.find((d) => d.id === doctorId) || doctors[0];
}

export function formatReminderLine(
  appt: Appointment,
  doctorName: string,
  todayIso: string,
  language: AppLanguage
): string {
  const typeLabel = getAppointmentTypeMeta(appt.type).label[language];
  const isToday = appt.date === todayIso;
  if (language === "hi") {
    return isToday
      ? `याद दिलाना: आज ${appt.time} बजे ${doctorName} के साथ ${typeLabel}`
      : `याद दिलाना: कल ${appt.time} बजे ${doctorName} के साथ ${typeLabel}`;
  }
  if (language === "kn") {
    return isToday
      ? `ನೆನಪು: ಇಂದು ${appt.time}ಕ್ಕೆ ${doctorName} ಅವರೊಂದಿಗೆ ${typeLabel}`
      : `ನೆನಪು: ನಾಳೆ ${appt.time}ಕ್ಕೆ ${doctorName} ಅವರೊಂದಿಗೆ ${typeLabel}`;
  }
  return isToday
    ? `Reminder: ${typeLabel} with ${doctorName} today at ${appt.time}`
    : `Reminder: ${typeLabel} with ${doctorName} tomorrow at ${appt.time}`;
}
