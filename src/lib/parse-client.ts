"use client";

import { heuristicSplit, isOnline, type ParsedSubject } from "./split";

/**
 * Parse raw text into prayer subjects.
 * - Online  -> asks the server LLM to split intelligently (with heuristic fallback).
 * - Offline -> uses the local heuristic splitter.
 */
export async function parseSubjects(
  text: string,
  opts: { useLlm?: boolean } = {}
): Promise<{ subjects: ParsedSubject[]; usedLlm: boolean }> {
  const trimmed = (text || "").trim();
  if (!trimmed) return { subjects: [], usedLlm: false };

  const wantLlm = opts.useLlm !== false && isOnline();

  if (wantLlm) {
    try {
      const res = await fetch("/api/parse-subjects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: trimmed, useLlm: true }),
      });
      if (res.ok) {
        const json = await res.json();
        const subjects: ParsedSubject[] = (json.subjects ?? []).map(
          (s: ParsedSubject) => ({
            title: s.title || "Sujet de prière",
            content: s.content || s.title || "",
          })
        );
        if (subjects.length > 0) {
          return { subjects, usedLlm: true };
        }
      }
    } catch {
      // network failed mid-request -> fall back to heuristic
    }
  }

  return { subjects: heuristicSplit(trimmed), usedLlm: false };
}
