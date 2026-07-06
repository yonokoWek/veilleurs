"use client";

import * as React from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";

interface DurationPickerProps {
  /** Duration in seconds. */
  value: number;
  /** Called with the new value in seconds. */
  onChange: (seconds: number) => void;
  id?: string;
  className?: string;
  /** Trigger height/style. */
  size?: "sm" | "md";
}

// Up to 24h per subject — covers long vigils.
const MAX_SEC = 86400;
const MAX_MIN = 1440;

const PRESETS = [
  { value: "30", label: "30 s" },
  { value: "60", label: "1 min" },
  { value: "120", label: "2 min" },
  { value: "180", label: "3 min" },
  { value: "300", label: "5 min" },
  { value: "600", label: "10 min" },
  { value: "900", label: "15 min" },
  { value: "1800", label: "30 min" },
  { value: "3600", label: "1 h" },
];

function formatLabel(sec: number): string {
  sec = Math.max(0, Math.round(sec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return s ? `${h}h ${m}min ${s}s` : `${h}h ${m}min`;
  if (sec < 60) return `${sec}s`;
  return s ? `${m}min ${s}s` : `${m}min`;
}

export function DurationPicker({
  value,
  onChange,
  id,
  className,
  size = "sm",
}: DurationPickerProps) {
  const isPreset = PRESETS.some((p) => Number(p.value) === value);
  const [custom, setCustom] = React.useState(!isPreset);

  // Stay in sync when the value changes externally (e.g. defaults).
  React.useEffect(() => {
    setCustom(!PRESETS.some((p) => Number(p.value) === value));
  }, [value]);

  const minutes = Math.floor(value / 60);
  const seconds = value % 60;

  const handleSelect = (v: string) => {
    if (v === "custom") {
      setCustom(true);
    } else {
      setCustom(false);
      onChange(Number(v));
    }
  };

  const setMin = (m: number) => {
    const clamped = Math.max(0, Math.min(MAX_MIN, Number.isFinite(m) ? m : 0));
    const next = Math.min(MAX_SEC, clamped * 60 + seconds);
    onChange(next);
  };
  const setSec = (s: number) => {
    const clamped = Math.max(0, Math.min(59, Number.isFinite(s) ? s : 0));
    const next = Math.min(MAX_SEC, minutes * 60 + clamped);
    onChange(next);
  };

  const triggerClass =
    size === "sm" ? "h-8 w-[120px]" : "h-9 w-[140px]";

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className ?? ""}`}>
      <Select
        value={custom ? "custom" : String(value)}
        onValueChange={handleSelect}
      >
        <SelectTrigger id={id} className={triggerClass}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {PRESETS.map((p) => (
            <SelectItem key={p.value} value={p.value}>
              {p.label}
            </SelectItem>
          ))}
          <SelectItem value="custom">Personnalisé…</SelectItem>
        </SelectContent>
      </Select>

      {custom ? (
        <div className="flex items-center gap-1.5">
          <Input
            type="number"
            inputMode="numeric"
            min={0}
            max={MAX_MIN}
            value={minutes}
            onChange={(e) => setMin(Number(e.target.value))}
            className="h-8 w-[64px]"
            aria-label="Minutes"
          />
          <span className="text-xs text-muted-foreground">min</span>
          <Input
            type="number"
            inputMode="numeric"
            min={0}
            max={59}
            value={seconds}
            onChange={(e) => setSec(Number(e.target.value))}
            className="h-8 w-[56px]"
            aria-label="Secondes"
          />
          <span className="text-xs text-muted-foreground">s</span>
          <span className="ml-1 text-xs text-muted-foreground">
            = {formatLabel(value)}
          </span>
        </div>
      ) : (
        <span className="text-xs text-muted-foreground">
          {formatLabel(value)}
        </span>
      )}
    </div>
  );
}
