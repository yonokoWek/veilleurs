export type PrayerSource = "manual" | "voice" | "pdf" | "docx";

export interface PrayerSubject {
  id: string;
  title: string;
  content: string;
  source: PrayerSource;
  durationSec: number;
  order: number;
  done: boolean;
  usedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ParsedSubject {
  title: string;
  content: string;
}
