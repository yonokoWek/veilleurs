"use client";

import { deflate, inflate } from "pako";
import type { PrayerSubject, PrayerSource } from "./types";

/**
 * Portable payload for sharing / backup of prayer subjects.
 * Designed to fit in a QR code (compressed) or a JSON file.
 */
export interface SharePayload {
  v: 1; // schema version
  app: "veilleurs";
  exportedAt: string;
  subjects: Array<{
    title: string;
    content: string;
    source: PrayerSource;
    durationSec: number;
  }>;
}

/** Max payload bytes per QR segment (safe for QR v40, low ECC). */
const QR_SEGMENT_BYTES = 900;

export function buildPayload(
  subjects: Pick<PrayerSubject, "title" | "content" | "source" | "durationSec">[]
): SharePayload {
  return {
    v: 1,
    app: "veilleurs",
    exportedAt: new Date().toISOString(),
    subjects: subjects.map((s) => ({
      title: s.title,
      content: s.content,
      source: s.source,
      durationSec: s.durationSec,
    })),
  };
}

/* ----------------------- JSON file (export / import) --------------------- */

export function payloadToJsonFile(
  payload: SharePayload
): { blob: Blob; filename: string } {
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  const stamp = new Date().toISOString().slice(0, 10);
  return { blob, filename: `veilleurs-sujets-${stamp}.json` };
}

export async function parsePayloadFile(file: File): Promise<SharePayload> {
  const text = await file.text();
  const data = JSON.parse(text) as SharePayload;
  if (!data || !Array.isArray(data.subjects)) {
    throw new Error("Fichier invalide : format de sujets incorrect.");
  }
  return normalizePayload(data);
}

/* --------------------------- QR encode / decode -------------------------- */

/**
 * Encodes a payload into one or more QR-string segments.
 * Each segment is `V1|<index>|<total>|<base64-gzip-data>`.
 */
export function encodeToQrSegments(payload: SharePayload): string[] {
  const json = JSON.stringify(payload);
  const compressed = deflate(json); // Uint8Array
  const b64 = uint8ToB64(compressed);

  if (b64.length <= QR_SEGMENT_BYTES) {
    return [`V1|1|1|${b64}`];
  }

  const total = Math.ceil(b64.length / QR_SEGMENT_BYTES);
  const segments: string[] = [];
  for (let i = 0; i < total; i++) {
    const chunk = b64.slice(i * QR_SEGMENT_BYTES, (i + 1) * QR_SEGMENT_BYTES);
    segments.push(`V1|${i + 1}|${total}|${chunk}`);
  }
  return segments;
}

/** Decodes a scanned QR text segment. Returns either progress info or the final payload. */
export function decodeQrScan(
  scanned: string,
  acc: Map<number, string>
): { done: false; received: number; total: number } | { done: true; payload: SharePayload } {
  const parts = scanned.split("|");
  if (parts.length < 4 || parts[0] !== "V1") {
    throw new Error("QR illisible (format inattendu).");
  }
  const index = Number(parts[1]);
  const total = Number(parts[2]);
  const data = parts.slice(3).join("|");
  if (!Number.isFinite(index) || !Number.isFinite(total)) {
    throw new Error("QR illisible (en-tête invalide).");
  }

  const next = new Map(acc);
  next.set(index, data);

  if (next.size < total) {
    return { done: false, received: next.size, total };
  }

  // All segments received — reassemble in order
  let b64 = "";
  for (let i = 1; i <= total; i++) {
    const seg = next.get(i);
    if (!seg) throw new Error(`Segment ${i}/${total} manquant.`);
    b64 += seg;
  }

  const compressed = b64ToUint8(b64);
  const json = inflate(compressed, { to: "string" });
  const payload = JSON.parse(json) as SharePayload;
  return { done: true, payload: normalizePayload(payload) };
}

/* ------------------------------ Web Share -------------------------------- */

export async function canWebShareFiles(): Promise<boolean> {
  if (typeof navigator === "undefined" || !("share" in navigator)) return false;
  try {
    return (
      typeof navigator.canShare === "function" &&
      navigator.canShare({
        files: [new File([new Blob(["x"], { type: "application/json" })], "t.json")],
      })
    );
  } catch {
    return false;
  }
}

export async function webSharePayload(payload: SharePayload): Promise<boolean> {
  const { blob, filename } = payloadToJsonFile(payload);
  const file = new File([blob], filename, { type: "application/json" });
  if (
    typeof navigator !== "undefined" &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [file] })
  ) {
    await navigator.share({
      files: [file],
      title: "Sujets de prière — Veilleurs",
      text: `${payload.subjects.length} sujet(s) de prière`,
    });
    return true;
  }
  return false;
}

/* ------------------------------- helpers --------------------------------- */

function normalizePayload(data: Partial<SharePayload>): SharePayload {
  const subjects = (data.subjects ?? []).map((s) => ({
    title: String(s.title ?? "Sujet de prière").slice(0, 120),
    content: String(s.content ?? "").trim(),
    source: (["manual", "voice", "pdf", "docx"].includes(s.source as string)
      ? s.source
      : "manual") as PrayerSource,
    durationSec: Math.max(
      5,
      Math.min(86400, Number(s.durationSec) || 120)
    ),
  }));
  return {
    v: 1,
    app: "veilleurs",
    exportedAt: data.exportedAt ?? new Date().toISOString(),
    subjects,
  };
}

function uint8ToB64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function b64ToUint8(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
