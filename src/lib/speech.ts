import { LanguageCode } from "../types";

interface SpeechRecognitionResultAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionResultAlternativeLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
  message?: string;
}

export interface SpeechRecognitionInstance extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

export function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionConstructor() !== null;
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function mapLanguageToSpeechLocale(lang: LanguageCode): string {
  switch (lang) {
    case "hi-IN":
      return "hi-IN";
    case "hinglish":
      return "en-IN";
    case "en-IN":
      return "en-IN";
    case "mr-IN":
      return "mr-IN";
    case "ta-IN":
      return "ta-IN";
    case "te-IN":
      return "te-IN";
    case "bn-IN":
      return "bn-IN";
    case "gu-IN":
      return "gu-IN";
    default:
      return "en-IN";
  }
}

export function mapSpeechErrorToMessage(errorCode: string): string {
  switch (errorCode) {
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone permission denied. Please allow mic access in your browser or use the text input below.";
    case "no-speech":
      return "Koi aawaz nahi sunai di (No speech detected). Please try speaking closer to the mic or type below.";
    case "audio-capture":
      return "Microphone not found or busy. Check your mic connection or type your command below.";
    case "network":
      return "Speech recognition needs an active connection. Please type your command below if offline.";
    case "aborted":
      return "";
    default:
      return "Voice capture mein dikkat aayi. Please try again or type your command.";
  }
}

export function speakText(
  text: string,
  lang: LanguageCode = "hinglish",
  onEnd?: () => void
): boolean {
  if (!isSpeechSynthesisSupported() || !text.trim()) {
    onEnd?.();
    return false;
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const targetLang = lang === "hi-IN" ? "hi-IN" : mapLanguageToSpeechLocale(lang);
    utterance.lang = targetLang;
    utterance.rate = 0.98;
    utterance.pitch = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const preferredVoice =
      voices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(targetLang.split("-")[0].toLowerCase())) ||
      voices.find((v) => v.lang.toLowerCase().includes("in"));
    if (preferredVoice) {
      utterance.voice = preferredVoice;
    }

    utterance.onend = () => onEnd?.();
    utterance.onerror = () => onEnd?.();
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    onEnd?.();
    return false;
  }
}

export function stopSpeaking(): void {
  if (isSpeechSynthesisSupported()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }
  }
}

export const LANGUAGE_OPTIONS: Array<{ value: LanguageCode; label: string; nativeHint: string }> = [
  { value: "hinglish", label: "Hinglish", nativeHint: "Hindi + English mix" },
  { value: "hi-IN", label: "Hindi", nativeHint: "हिन्दी" },
  { value: "en-IN", label: "English (India)", nativeHint: "Indian English" },
  { value: "mr-IN", label: "Marathi", nativeHint: "मराठी" },
  { value: "ta-IN", label: "Tamil", nativeHint: "தமிழ்" },
  { value: "te-IN", label: "Telugu", nativeHint: "తెలుగు" },
  { value: "bn-IN", label: "Bengali", nativeHint: "বাংলা" },
  { value: "gu-IN", label: "Gujarati", nativeHint: "ગુજરાતી" },
];
