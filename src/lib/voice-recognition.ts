"use client";

/**
 * Thin wrapper around the Web Speech API (SpeechRecognition).
 * Works fully offline on devices that ship a local speech engine
 * (most modern Android/iOS/desktop browsers). Falls back gracefully
 * when unavailable.
 */

export interface VoiceRecognitionHandlers {
  onPartial: (text: string) => void;
  onFinal: (text: string) => void;
  onError: (message: string) => void;
  onEnd: () => void;
}

export interface VoiceRecognitionController {
  start: () => void;
  stop: () => void;
  supported: boolean;
}

type AnyRecognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((e: unknown) => void) | null;
  onerror: ((e: unknown) => void) | null;
  onend: (() => void) | null;
};

function getRecognitionCtor(): (new () => AnyRecognition) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => AnyRecognition;
    webkitSpeechRecognition?: new () => AnyRecognition;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function isVoiceSupported(): boolean {
  return getRecognitionCtor() !== null;
}

export function createVoiceRecognition(
  lang: string,
  handlers: VoiceRecognitionHandlers
): VoiceRecognitionController {
  const Ctor = getRecognitionCtor();

  if (!Ctor) {
    return {
      supported: false,
      start: () => handlers.onError("La reconnaissance vocale n'est pas supportée par ce navigateur."),
      stop: () => {},
    };
  }

  const rec = new Ctor();
  rec.lang = lang;
  rec.continuous = true;
  rec.interimResults = true;
  rec.maxAlternatives = 1;

  let finalText = "";

  rec.onresult = (event: unknown) => {
    const e = event as {
      resultIndex: number;
      results: ArrayLike<{
        isFinal: boolean;
        0: { transcript: string };
      }>;
    };
    let interim = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const res = e.results[i];
      const transcript = res[0].transcript;
      if (res.isFinal) {
        finalText += transcript;
      } else {
        interim += transcript;
      }
    }
    handlers.onPartial((finalText + " " + interim).trim());
    if (finalText.trim()) {
      handlers.onFinal(finalText.trim());
    }
  };

  rec.onerror = (event: unknown) => {
    const e = event as { error?: string };
    const code = e?.error ?? "unknown";
    let msg: string;
    switch (code) {
      case "not-allowed":
      case "service-not-allowed":
        msg = "Micro bloqué. Autorisez l'accès au micro dans le navigateur.";
        break;
      case "no-speech":
        msg = "Aucune parole détectée.";
        break;
      case "network":
        msg = "Reconnaissance vocale réseau indisponible. Réessayez hors ligne si votre appareil le supporte.";
        break;
      case "aborted":
        msg = "Enregistrement interrompu.";
        break;
      default:
        msg = `Erreur de reconnaissance vocale : ${code}`;
    }
    handlers.onError(msg);
  };

  rec.onend = () => {
    handlers.onEnd();
  };

  return {
    supported: true,
    start: () => {
      finalText = "";
      try {
        rec.start();
      } catch {
        // start() throws if already started — ignore
      }
    },
    stop: () => {
      try {
        rec.stop();
      } catch {
        // ignore
      }
    },
  };
}
