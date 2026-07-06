"use client";

import * as React from "react";
import { Mic, Square, Loader2, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import {
  createVoiceRecognition,
  isVoiceSupported,
  type VoiceRecognitionController,
} from "@/lib/voice-recognition";

interface VoiceRecorderProps {
  onTranscribed: (text: string) => void;
}

type Status = "idle" | "recording" | "uploading";

export function VoiceRecorder({ onTranscribed }: VoiceRecorderProps) {
  const supported = React.useMemo(() => isVoiceSupported(), []);
  const [status, setStatus] = React.useState<Status>("idle");
  const [seconds, setSeconds] = React.useState(0);
  const [partial, setPartial] = React.useState("");
  const timerRef = React.useRef<ReturnType<typeof setInterval> | null>(null);
  const ctrlRef = React.useRef<VoiceRecognitionController | null>(null);
  const finalRef = React.useRef("");

  const stopTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  React.useEffect(() => {
    return () => {
      stopTimer();
      ctrlRef.current?.stop();
    };
  }, []);

  const startRecording = () => {
    if (!supported) {
      toast.error("Reconnaissance vocale non supportée", {
        description:
          "Utilisez Chrome, Edge ou Safari récent, ou saisissez le texte manuellement.",
      });
      return;
    }

    finalRef.current = "";
    setPartial("");

    const ctrl = createVoiceRecognition("fr-FR", {
      onPartial: (t) => setPartial(t),
      onFinal: (t) => {
        finalRef.current = t;
        setPartial(t);
      },
      onError: (msg) => {
        toast.error("Reconnaissance vocale", { description: msg });
        stopRecording();
      },
      onEnd: () => {
        const text = finalRef.current.trim();
        setStatus("idle");
        stopTimer();
        if (text) {
          onTranscribed(text);
          toast.success("Transcription reçue");
        } else {
          toast.error("Aucune parole détectée");
        }
        setPartial("");
        setSeconds(0);
      },
    });
    ctrlRef.current = ctrl;
    ctrl.start();
    setStatus("recording");
    setSeconds(0);
    timerRef.current = setInterval(() => setSeconds((s) => s + 1), 1000);
  };

  const stopRecording = () => {
    setStatus("uploading");
    stopTimer();
    ctrlRef.current?.stop();
  };

  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");

  return (
    <div className="flex flex-col items-center gap-4 py-2">
      <div className="relative flex h-28 w-28 items-center justify-center">
        {status === "recording" && (
          <span className="absolute inset-0 rounded-full bg-rose-500/20 animate-breathe" />
        )}
        <button
          type="button"
          onClick={status === "idle" ? startRecording : stopRecording}
          disabled={!supported || status === "uploading"}
          aria-label={
            status === "recording" ? "Arrêter l'enregistrement" : "Enregistrer"
          }
          className="relative flex h-20 w-20 items-center justify-center rounded-full bg-rose-600 text-white shadow-lg transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {status === "idle" && <Mic className="h-8 w-8" />}
          {status === "recording" && <Square className="h-7 w-7" />}
          {status === "uploading" && (
            <Loader2 className="h-7 w-7 animate-spin" />
          )}
        </button>
      </div>

      <div className="min-h-[2.5rem] text-center">
        {status === "idle" && (
          <p className="text-sm text-muted-foreground">
            Appuyez pour dicter vos sujets de prière
          </p>
        )}
        {status === "recording" && (
          <div className="space-y-1">
            <p className="text-sm font-medium tabular-nums">
              Enregistrement… {mm}:{ss}
            </p>
            {partial && (
              <p className="max-w-md text-xs italic text-muted-foreground">
                « {partial.slice(-120)} »
              </p>
            )}
          </div>
        )}
        {status === "uploading" && (
          <p className="text-sm font-medium">Finalisation…</p>
        )}
      </div>

      <div className="flex items-center gap-2 rounded-md bg-muted/60 px-3 py-1.5 text-xs text-muted-foreground">
        <AlertCircle className="h-3.5 w-3.5" />
        <span>
          {supported
            ? "Parlez distinctement, séparez chaque sujet par une pause."
            : "Non supporté ici — utilisez l'onglet Texte ou un fichier."}
        </span>
      </div>
    </div>
  );
}
