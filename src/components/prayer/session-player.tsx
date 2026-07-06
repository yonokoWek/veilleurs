"use client";

import * as React from "react";
import {
  Play,
  Pause,
  SkipForward,
  SkipBack,
  RotateCcw,
  Repeat,
  Bell,
  BellOff,
  CheckCircle2,
  Timer as TimerIcon,
  Hand,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { usePrayerStore, useOrderedSubjects } from "@/lib/prayer-store";

interface SessionPlayerProps {
  onChanged: () => void;
}

function formatTime(sec: number) {
  sec = Math.max(0, Math.floor(sec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) {
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

const RADIUS = 120;
const CIRC = 2 * Math.PI * RADIUS;

export function SessionPlayer({ onChanged }: SessionPlayerProps) {
  const subjects = useOrderedSubjects();
  const hydrated = usePrayerStore((s) => s._hydrated);
  const update = usePrayerStore((s) => s.update);

  const [index, setIndex] = React.useState(0);
  const [remaining, setRemaining] = React.useState(0);
  const [running, setRunning] = React.useState(false);
  const [loop, setLoop] = React.useState(false);
  const [sound, setSound] = React.useState(true);
  const [finished, setFinished] = React.useState(false);
  const audioCtxRef = React.useRef<AudioContext | null>(null);
  // ref mirror of subjects/running so the interval closure stays fresh
  const subjectsRef = React.useRef(subjects);
  const runningRef = React.useRef(running);
  React.useEffect(() => {
    subjectsRef.current = subjects;
  }, [subjects]);
  React.useEffect(() => {
    runningRef.current = running;
  }, [running]);

  const total = subjects.length;
  const current = subjects[index];

  // Keep index valid when subjects change
  React.useEffect(() => {
    if (total === 0) {
      setIndex(0);
      setRemaining(0);
      setRunning(false);
      return;
    }
    setIndex((i) => Math.min(i, total - 1));
  }, [total]);

  // Reset remaining when the current subject changes (and not running)
  React.useEffect(() => {
    if (current && !running) {
      setRemaining(current.durationSec);
    }
  }, [current?.id, current?.durationSec, running]);

  // Reset remaining on manual index change
  React.useEffect(() => {
    if (current) {
      setRemaining(current.durationSec);
    }
  }, [index]);

  const beep = React.useCallback(() => {
    if (!sound) return;
    try {
      if (!audioCtxRef.current) {
        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        audioCtxRef.current = new Ctx();
      }
      const ctx = audioCtxRef.current;
      const now = ctx.currentTime;
      [880, 1175].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0, now + i * 0.18);
        gain.gain.linearRampToValueAtTime(0.18, now + i * 0.18 + 0.02);
        gain.gain.exponentialRampToValueAtTime(
          0.0001,
          now + i * 0.18 + 0.5
        );
        osc.connect(gain).connect(ctx.destination);
        osc.start(now + i * 0.18);
        osc.stop(now + i * 0.18 + 0.52);
      });
    } catch {
      /* ignore */
    }
  }, [sound]);

  const markDone = React.useCallback(
    (id: string) => {
      update(id, { done: true });
      onChanged();
    },
    [update, onChanged]
  );

  const advance = React.useCallback(
    (dir: 1 | -1 = 1) => {
      const list = subjectsRef.current;
      if (list.length === 0) return;
      setIndex((prev) => {
        let next = prev + dir;
        if (next >= list.length) {
          if (loop) {
            next = 0;
          } else {
            setRunning(false);
            setFinished(true);
            toast.success("Session terminée", {
              description: "Tous les sujets ont été priés. 🙏",
            });
            return prev;
          }
        }
        if (next < 0) next = list.length - 1;
        return next;
      });
    },
    [loop]
  );

  // Countdown loop — depends on running only; reads fresh state via refs
  React.useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setRemaining((r) => {
        if (r > 1) return r - 1;
        // time's up
        const list = subjectsRef.current;
        const curIdx = Math.min(
          list.findIndex((_, idx) => idx === index),
          list.length - 1
        );
        const cur = list[curIdx];
        if (cur) markDone(cur.id);
        beep();
        // schedule advance to next subject
        queueMicrotask(() => advance(1));
        return 0;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running, index, advance, beep, markDone]);

  const start = () => {
    if (total === 0) {
      toast.error("Aucun sujet de prière", {
        description: "Ajoutez d'abord des sujets à votre bibliothèque.",
      });
      return;
    }
    setFinished(false);
    if (audioCtxRef.current?.state === "suspended") {
      audioCtxRef.current.resume();
    }
    if (remaining === 0) {
      setRemaining(current?.durationSec ?? 0);
    }
    setRunning(true);
  };
  const pause = () => setRunning(false);

  const reset = () => {
    setRunning(false);
    setFinished(false);
    setIndex(0);
    setRemaining(current?.durationSec ?? 0);
  };

  const jumpTo = (i: number) => {
    setRunning(false);
    setFinished(false);
    setIndex(i);
    setRemaining(subjects[i]?.durationSec ?? 0);
  };

  if (!hydrated) {
    return (
      <div className="flex h-64 items-center justify-center text-muted-foreground">
        Chargement…
      </div>
    );
  }

  if (total === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed py-16 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-muted">
          <Hand className="h-7 w-7 text-muted-foreground" />
        </div>
        <div>
          <p className="font-medium">Prêt à prier ?</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Ajoutez des sujets dans la bibliothèque pour démarrer une session.
          </p>
        </div>
      </div>
    );
  }

  const progress = current
    ? 1 - remaining / (current.durationSec || 1)
    : 0;
  const dashOffset = CIRC * (1 - progress);

  return (
    <div className="space-y-5">
      {/* Timer */}
      <div className="flex flex-col items-center gap-5">
        <div className="relative flex h-[280px] w-[280px] items-center justify-center">
          <svg
            className="absolute inset-0 -rotate-90"
            viewBox="0 0 280 280"
            width="280"
            height="280"
          >
            <circle
              cx="140"
              cy="140"
              r={RADIUS}
              fill="none"
              stroke="var(--muted)"
              strokeWidth="10"
            />
            <circle
              cx="140"
              cy="140"
              r={RADIUS}
              fill="none"
              stroke="var(--accent-warm)"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={CIRC}
              strokeDashoffset={dashOffset}
              style={{
                transition: running ? "stroke-dashoffset 1s linear" : "none",
              }}
            />
          </svg>

          {running && (
            <span className="absolute h-[200px] w-[200px] rounded-full bg-amber-500/10 animate-breathe" />
          )}

          <div className="relative z-10 flex flex-col items-center text-center">
            <span className="text-5xl font-bold tabular-nums tracking-tight">
              {formatTime(remaining)}
            </span>
            <span className="mt-1 text-xs uppercase tracking-wide text-muted-foreground">
              {running ? "en prière" : finished ? "terminé" : "en pause"}
            </span>
          </div>
        </div>

        {/* Current subject card */}
        <div className="w-full max-w-xl rounded-xl border bg-card p-5 text-center shadow-sm">
          <div className="mb-2 flex items-center justify-center gap-2">
            <Badge variant="secondary" className="gap-1">
              <TimerIcon className="h-3 w-3" />
              {index + 1} / {total}
            </Badge>
            <Badge
              variant="outline"
              className="gap-1"
              style={{ color: "var(--accent-warm)" }}
            >
              {formatTime(current?.durationSec ?? 0)}
            </Badge>
          </div>
          <h2 className="text-xl font-semibold leading-snug">
            {current?.title}
          </h2>
          {current?.content && (
            <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">
              {current.content}
            </p>
          )}
          {current?.done && (
            <span className="mt-3 inline-flex items-center gap-1 text-xs text-emerald-600">
              <CheckCircle2 className="h-3.5 w-3.5" /> déjà prié
            </span>
          )}
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button
            variant="outline"
            size="icon"
            className="h-11 w-11"
            onClick={() => {
              setRunning(false);
              setRemaining(current?.durationSec ?? 0);
            }}
            aria-label="Recommencer ce sujet"
            title="Recommencer ce sujet"
          >
            <RotateCcw className="h-5 w-5" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="h-11 w-11"
            onClick={() => advance(-1)}
            disabled={total < 2}
            aria-label="Sujet précédent"
          >
            <SkipBack className="h-5 w-5" />
          </Button>

          {running ? (
            <Button
              size="lg"
              onClick={pause}
              className="h-14 w-14 rounded-full bg-amber-600 p-0 text-white hover:bg-amber-700"
              aria-label="Pause"
            >
              <Pause className="h-6 w-6" />
            </Button>
          ) : (
            <Button
              size="lg"
              onClick={start}
              className="h-14 w-14 rounded-full bg-amber-600 p-0 text-white hover:bg-amber-700"
              aria-label="Démarrer"
            >
              <Play className="ml-0.5 h-6 w-6" />
            </Button>
          )}

          <Button
            variant="outline"
            size="icon"
            className="h-11 w-11"
            onClick={() => advance(1)}
            disabled={total < 2}
            aria-label="Sujet suivant"
          >
            <SkipForward className="h-5 w-5" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="h-11 w-11"
            onClick={reset}
            aria-label="Réinitialiser la session"
            title="Réinitialiser"
          >
            <RotateCcw className="h-5 w-5" />
          </Button>
        </div>

        {/* Toggles */}
        <div className="flex flex-wrap items-center justify-center gap-5">
          <label className="flex items-center gap-2 text-sm">
            <Switch checked={loop} onCheckedChange={setLoop} id="loop" />
            <Label
              htmlFor="loop"
              className="flex items-center gap-1 cursor-pointer"
            >
              <Repeat className="h-3.5 w-3.5" /> Boucle
            </Label>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <Switch checked={sound} onCheckedChange={setSound} id="sound" />
            <Label
              htmlFor="sound"
              className="flex items-center gap-1 cursor-pointer"
            >
              {sound ? (
                <Bell className="h-3.5 w-3.5" />
              ) : (
                <BellOff className="h-3.5 w-3.5" />
              )}{" "}
              Son
            </Label>
          </label>
        </div>
      </div>

      {/* Quick nav */}
      <div className="flex flex-wrap justify-center gap-1.5">
        {subjects.map((s, i) => (
          <button
            key={s.id}
            onClick={() => jumpTo(i)}
            aria-label={`Aller au sujet ${i + 1}`}
            className={`h-2.5 rounded-full transition ${
              i === index
                ? "w-6 bg-amber-600"
                : s.done
                ? "bg-emerald-500/60"
                : "bg-muted-foreground/30 hover:bg-muted-foreground/60"
            }`}
          />
        ))}
      </div>
    </div>
  );
}
