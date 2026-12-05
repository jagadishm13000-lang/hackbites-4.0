import type { AppLanguage } from "../types/maternal";

export type NotificationPermissionState =
  | NotificationPermission
  | "unsupported";

export const DEFAULT_WATER_REMINDER_TIMES = [
  "09:00",
  "12:00",
  "15:00",
  "18:00",
  "20:00",
];

export function getNotificationPermission(): NotificationPermissionState {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  return Notification.permission;
}

export async function requestWaterReminderPermission(): Promise<NotificationPermissionState> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  if (Notification.permission === "granted") {
    return "granted";
  }
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return Notification.permission || "denied";
  }
}

export function getWaterReminderMessage(
  waterGlasses: number,
  language: AppLanguage
): { title: string; body: string } {
  const remaining = Math.max(0, 8 - waterGlasses);

  if (language === "hi") {
    return {
      title: "💧 पानी पीने का समय!",
      body:
        remaining > 0
          ? `आज आपने ${waterGlasses} / 8 गिलास पिए हैं। एक गिलास साफ पानी पिएं और टैप करें।`
          : `शाबाश! आपने आज 8 गिलास पानी पूरा कर लिया है।`,
    };
  }

  if (language === "kn") {
    return {
      title: "💧 ನೀರು ಕುಡಿಯುವ ಸಮಯ!",
      body:
        remaining > 0
          ? `ಇಂದು ನೀವು ${waterGlasses} / 8 ಲೋಟ ನೀರು ಕುಡಿದಿದ್ದೀರಿ. ಈಗ ಒಂದು ಲೋಟ ನೀರು ಕುಡಿಯಿರಿ.`
          : `ಅಭಿನಂದನೆಗಳು! ಇಂದು ನೀವು 8 ಲೋಟ ನೀರು ಕುಡಿದಿದ್ದೀರಿ.`,
    };
  }

  return {
    title: "💧 Time to drink water!",
    body:
      remaining > 0
        ? `You have logged ${waterGlasses} of 8 glasses today. Take a slow sip and tap to log your glass.`
        : "Wonderful! You reached all 8 glasses of water today.",
  };
}

export function triggerWaterPushNotification(
  waterGlasses: number,
  language: AppLanguage,
  onNotificationClick?: () => void
): { deliveredNative: boolean; title: string; body: string } {
  const { title, body } = getWaterReminderMessage(waterGlasses, language);

  if (
    typeof window !== "undefined" &&
    "Notification" in window &&
    Notification.permission === "granted"
  ) {
    try {
      const notification = new Notification(title, {
        body,
        tag: "mhc-water-reminder",
      });
      notification.onclick = () => {
        window.focus();
        onNotificationClick?.();
        notification.close();
      };
      return { deliveredNative: true, title, body };
    } catch {
      // Fallback for environments where new Notification() is disallowed (e.g. strict iframe)
      return { deliveredNative: false, title, body };
    }
  }

  return { deliveredNative: false, title, body };
}

export function formatTimeLabel(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}
