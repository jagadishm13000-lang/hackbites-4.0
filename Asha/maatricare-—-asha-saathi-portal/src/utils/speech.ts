import { Language } from '../types/portal';

export interface SpeechCapability {
  supported: boolean;
  hasKannadaVoice: boolean;
  kannadaVoice: SpeechSynthesisVoice | null;
  englishVoice: SpeechSynthesisVoice | null;
}

export function detectSpeechCapability(): SpeechCapability {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return {
      supported: false,
      hasKannadaVoice: false,
      kannadaVoice: null,
      englishVoice: null,
    };
  }

  const voices = window.speechSynthesis.getVoices() || [];
  const kannadaVoice =
    voices.find((v) => v.lang.toLowerCase().startsWith('kn')) || null;
  const englishVoice =
    voices.find((v) => v.lang.toLowerCase().startsWith('en-in')) ||
    voices.find((v) => v.lang.toLowerCase().startsWith('en')) ||
    null;

  return {
    supported: true,
    hasKannadaVoice: Boolean(kannadaVoice),
    kannadaVoice,
    englishVoice,
  };
}

/**
 * Strips technical identifiers (e.g., HH-KLP-104, IDs, URLs) so voice output
 * stays natural and focused on maternal guidance.
 */
export function sanitizeForSpeech(text: string): string {
  return text
    .replace(/\b[A-Z]{2,}-\w+-\d+\b/g, '')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function speakText(params: {
  text: string;
  lang: Language;
  onEnd: () => void;
  onError: (message: string) => void;
}): { started: boolean; unavailableKannada: boolean } {
  const cap = detectSpeechCapability();
  if (!cap.supported) {
    params.onError('Speech playback is unavailable on this browser.');
    return { started: false, unavailableKannada: params.lang === 'kn' };
  }

  if (params.lang === 'kn' && !cap.hasKannadaVoice) {
    // Do NOT claim Kannada voice support works if no Kannada voice exists on this device
    return { started: false, unavailableKannada: true };
  }

  window.speechSynthesis.cancel();
  const cleanText = sanitizeForSpeech(params.text);
  const utterance = new SpeechSynthesisUtterance(cleanText);
  utterance.rate = 0.94;
  utterance.lang = params.lang === 'kn' ? 'kn-IN' : 'en-IN';
  if (params.lang === 'kn' && cap.kannadaVoice) {
    utterance.voice = cap.kannadaVoice;
  } else if (params.lang === 'en' && cap.englishVoice) {
    utterance.voice = cap.englishVoice;
  }

  utterance.onend = params.onEnd;
  utterance.onerror = () => params.onError('Audio playback could not be completed on this device.');

  window.speechSynthesis.speak(utterance);
  return { started: true, unavailableKannada: false };
}
