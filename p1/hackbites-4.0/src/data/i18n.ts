import type { AppLanguage } from "../types/maternal";

export interface EpdsQuestionCopy {
  id: string;
  emoji: string;
  question: Record<AppLanguage, string>;
  options: Array<{
    emoji: string;
    label: Record<AppLanguage, string>;
    score: number; // 0 = best, 3 = needs most gentle support
  }>;
}

export const EPDS_SIMPLE_QUESTIONS: EpdsQuestionCopy[] = [
  {
    id: "q_laugh",
    emoji: "🌼",
    question: {
      en: "Could you smile or laugh at something nice today?",
      hi: "क्या आज आप किसी अच्छी बात पर मुस्कुरा या हँस पाईं?",
      kn: "ಇಂದು ನೀವು ಯಾವುದಾದರೂ ಒಳ್ಳೆಯ ವಿಷಯಕ್ಕೆ ನಗಲು ಸಾಧ್ಯವಾಯಿತೇ?",
    },
    options: [
      { emoji: "😄", label: { en: "Yes, often", hi: "हाँ, कई बार", kn: "ಹೌದು, ಹಲವು ಬಾರಿ" }, score: 0 },
      { emoji: "🙂", label: { en: "A little bit", hi: "थोड़ा बहुत", kn: "ಸ್ವಲ್ಪ" }, score: 1 },
      { emoji: "😐", label: { en: "Not much", hi: "बहुत कम", kn: "ಹೆಚ್ಚಾಗಿ ಇಲ್ಲ" }, score: 2 },
      { emoji: "😔", label: { en: "Not at all", hi: "बिल्कुल नहीं", kn: "ಇಲ್ಲವೇ ಇಲ್ಲ" }, score: 3 },
    ],
  },
  {
    id: "q_joy",
    emoji: "☀️",
    question: {
      en: "Did you look forward to anything good in your day?",
      hi: "क्या आज किसी अच्छी चीज़ का इंतज़ार कर के खुशी महसूस हुई?",
      kn: "ಇಂದು ನಿಮ್ಮ ದಿನದಲ್ಲಿ ಒಳ್ಳೆಯದನ್ನು ನಿರೀಕ್ಷಿಸಿ ಖುಷಿಪಟ್ಟಿರಾ?",
    },
    options: [
      { emoji: "🌟", label: { en: "Yes, happily", hi: "हाँ, खुशी से", kn: "ಹೌದು, ಸಂತೋಷದಿಂದ" }, score: 0 },
      { emoji: "🌤️", label: { en: "Somewhat", hi: "थोड़ा सा", kn: "ಸ್ವಲ್ಪ ಮಟ್ಟಿಗೆ" }, score: 1 },
      { emoji: "🌥️", label: { en: "Hardly", hi: "मुश्किल से", kn: "ತುಂಬಾ ಕಡಿಮೆ" }, score: 2 },
      { emoji: "🌧️", label: { en: "No", hi: "नहीं", kn: "ಇಲ್ಲ" }, score: 3 },
    ],
  },
  {
    id: "q_worry",
    emoji: "💭",
    question: {
      en: "Did worries feel heavy or hard to handle today?",
      hi: "क्या आज चिंता या डर बहुत ज़्यादा भारी लगा?",
      kn: "ಇಂದು ಚಿಂತೆ ಅಥವಾ ಭಯ ನಿಭಾಯಿಸಲು ಕಷ್ಟವೆನಿಸಿತೇ?",
    },
    options: [
      { emoji: "😌", label: { en: "No, felt calm", hi: "नहीं, शांत थी", kn: "ಇಲ್ಲ, ಶಾಂತವಾಗಿದ್ದೆ" }, score: 0 },
      { emoji: "🙂", label: { en: "Just a little", hi: "बस थोड़ा सा", kn: "ಸ್ವಲ್ಪ ಮಾತ್ರ" }, score: 1 },
      { emoji: "😟", label: { en: "Yes, sometimes", hi: "हाँ, कभी-कभी", kn: "ಹೌದು, ಕೆಲವೊಮ್ಮೆ" }, score: 2 },
      { emoji: "😣", label: { en: "Yes, very often", hi: "हाँ, बहुत ज़्यादा", kn: "ಹೌದು, ತುಂಬಾ" }, score: 3 },
    ],
  },
  {
    id: "q_sleep",
    emoji: "🌙",
    question: {
      en: "Did feeling sad or uneasy make it hard to rest?",
      hi: "क्या उदासी या बेचैनी की वजह से आराम करने में मुश्किल हुई?",
      kn: "ಬೇಸರ ಅಥವಾ ಆತಂಕದಿಂದ ವಿಶ್ರಾಂತಿ ಪಡೆಯಲು ಕಷ್ಟವಾಯಿತೇ?",
    },
    options: [
      { emoji: "😴", label: { en: "Rested well", hi: "अच्छे से आराम मिला", kn: "ಚೆನ್ನಾಗಿ ವಿಶ್ರಾಂತಿ ಸಿಕ್ಕಿತು" }, score: 0 },
      { emoji: "🛌", label: { en: "Mostly okay", hi: "ज़्यादातर ठीक", kn: "ಹೆಚ್ಚಾಗಿ ಸರಿ" }, score: 1 },
      { emoji: "😕", label: { en: "Slept poorly", hi: "नींद कम आई", kn: "ಸರಿಯಾಗಿ ನಿದ್ದೆ ಬರಲಿಲ್ಲ" }, score: 2 },
      { emoji: "😢", label: { en: "Very hard to rest", hi: "आराम बिल्कुल नहीं मिला", kn: "ವಿಶ್ರಾಂತಿ ತುಂಬಾ ಕಷ್ಟ" }, score: 3 },
    ],
  },
];

export const UI_COPY = {
  brand: {
    en: "Maternal Health Connect",
    hi: "मातृ स्वास्थ्य कनेक्ट",
    kn: "ತಾಯಂದಿರ ಆರೋಗ್ಯ ಸಂಪರ್ಕ",
  },
  nav: {
    home: { en: "Home", hi: "होम", kn: "ಮನೆ" },
    checkin: { en: "Check-In", hi: "जाँच", kn: "ಪರಿಶೀಲನೆ" },
    nutrition: { en: "Nutrition", hi: "पोषण", kn: "ಆಹಾರ" },
    appointments: { en: "Appointments", hi: "डॉक्टर भेंट", kn: "ಭೇಟಿಗಳು" },
    progress: { en: "Progress", hi: "प्रगति", kn: "ಪ್ರಗತಿ" },
    asha: { en: "My ASHA", hi: "आशा दीदी", kn: "ಆಶಾ" },
  },
  listen: {
    en: "Listen",
    hi: "सुनें",
    kn: "ಕೇಳಿ",
  },
  stopListening: {
    en: "Stop",
    hi: "रोकें",
    kn: "ನಿಲ್ಲಿಸಿ",
  },
  greeting: {
    en: "Namaste",
    hi: "नमस्ते",
    kn: "ನಮಸ್ಕಾರ",
  },
  weekLabel: {
    en: "Week",
    hi: "सप्ताह",
    kn: "ವಾರ",
  },
  of40: {
    en: "of 40",
    hi: "40 में से",
    kn: "40 ರಲ್ಲಿ",
  },
  postpartumWeek: {
    en: "Weeks with baby",
    hi: "शिशु के साथ सप्ताह",
    kn: "ಮಗುವಿನೊಂದಿಗೆ ವಾರಗಳು",
  },
  talkToAsha: {
    en: "Talk to my ASHA",
    hi: "आशा दीदी से बात करें",
    kn: "ನನ್ನ ಆಶಾ ಜೊತೆ ಮಾತನಾಡಿ",
  },
  dailyCheckInCta: {
    en: "Start Today's Check-In",
    hi: "आज की जाँच शुरू करें",
    kn: "ಇಂದಿನ ಪರಿಶೀಲನೆ ಪ್ರಾರಂಭಿಸಿ",
  },
  editProfile: {
    en: "Setup Profile",
    hi: "प्रोफ़ाइल बदलें",
    kn: "ಪ್ರೊಫೈಲ್ ಬದಲಿಸಿ",
  },
} as const;
