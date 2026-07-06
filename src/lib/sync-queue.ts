"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { get, set, del } from "idb-keyval";
import { usePrayerStore } from "./prayer-store";
import { heuristicSplit, type ParsedSubject } from "./split";

/**
 * Background sync queue.
 *
 * When the user adds subjects offline (heuristic split), we enqueue an
 * `llm-enhance` task holding the raw text + the created subject ids. When the
 * network comes back online, the queue is processed: the LLM re-splits the
 * text into cleaner titles/contents, and the matching subjects are updated
 * in place.
 *
 * The processing happens while the app is open (web PWAs cannot run truly
 * headless background jobs reliably across browsers).
 */

export type SyncTaskType = "llm-enhance";

export interface SyncTask {
  id: string;
  type: SyncTaskType;
  rawText: string;
  subjectIds: string[]; // subjects created from this rawText, to update
  createdAt: string;
  attempts: number;
  lastError?: string;
}

interface SyncQueueState {
  tasks: SyncTask[];
  processing: boolean;
  lastProcessedAt: string | null;
  _hydrated: boolean;

  enqueue: (task: Omit<SyncTask, "id" | "createdAt" | "attempts">) => void;
  remove: (id: string) => void;
  clear: () => void;
  setProcessing: (v: boolean) => void;
  setHydrated: (v: boolean) => void;
  updateTask: (id: string, patch: Partial<SyncTask>) => void;
}

const STORAGE_KEY = "veilleurs-sync-queue";

const idbStorage = {
  getItem: async (name: string): Promise<string | null> => {
    const val = await get<string>(name);
    return val ?? null;
  },
  setItem: async (name: string, value: string): Promise<void> => {
    await set(name, value);
  },
  removeItem: async (name: string): Promise<void> => {
    await del(name);
  },
};

function uid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `t-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export const useSyncQueue = create<SyncQueueState>()(
  persist(
    (set, get) => ({
      tasks: [],
      processing: false,
      lastProcessedAt: null,
      _hydrated: false,

      enqueue: (task) =>
        set((st) => ({
          tasks: [
            ...st.tasks,
            {
              id: uid(),
              createdAt: new Date().toISOString(),
              attempts: 0,
              ...task,
            },
          ],
        })),

      remove: (id) =>
        set((st) => ({ tasks: st.tasks.filter((t) => t.id !== id) })),

      clear: () => set({ tasks: [] }),

      setProcessing: (v) => set({ processing: v }),
      setHydrated: (v) => set({ _hydrated: v }),
      updateTask: (id, patch) =>
        set((st) => ({
          tasks: st.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)),
        })),
    }),
    {
      name: STORAGE_KEY,
      storage: createJSONStorage(() => idbStorage),
      partialize: (st) => ({ tasks: st.tasks }),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated(true);
      },
    }
  )
);

/* ------------------------------ processing -------------------------------- */

async function processTask(
  task: SyncTask
): Promise<{ parsed: ParsedSubject[]; usedLlm: boolean }> {
  // Try the online LLM endpoint (server calls z-ai-web-dev-sdk).
  try {
    const res = await fetch("/api/parse-subjects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: task.rawText, useLlm: true }),
    });
    if (res.ok) {
      const json = await res.json();
      const parsed: ParsedSubject[] = (json.subjects ?? []).map(
        (s: ParsedSubject) => ({
          title: s.title || "Sujet de prière",
          content: s.content || s.title || "",
        })
      );
      if (parsed.length > 0) return { parsed, usedLlm: true };
    }
  } catch {
    // fall through to heuristic
  }
  return { parsed: heuristicSplit(task.rawText), usedLlm: false };
}

/**
 * Process all pending tasks. Returns the number of tasks successfully
 * processed. Designed to be called on `online` event and also on app focus.
 */
export async function processQueue(
  onProgress?: (info: { ok: number; failed: number; enhanced: number }) => void
): Promise<{ ok: number; failed: number; enhanced: number }> {
  const state = useSyncQueue.getState();
  if (state.processing) return { ok: 0, failed: 0, enhanced: 0 };
  if (state.tasks.length === 0) return { ok: 0, failed: 0, enhanced: 0 };
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return { ok: 0, failed: 0, enhanced: 0 };
  }

  state.setProcessing(true);
  let ok = 0;
  let failed = 0;
  let enhanced = 0;

  try {
    const tasks = [...state.tasks];
    for (const task of tasks) {
      try {
        const { parsed, usedLlm } = await processTask(task);

        // Map parsed subjects back onto the created subjects (by order).
        const store = usePrayerStore.getState();
        const subjects = [...store.subjects].sort(
          (a, b) => a.order - b.order || a.createdAt.localeCompare(b.createdAt)
        );
        const targets = task.subjectIds
          .map((id) => subjects.find((s) => s.id === id))
          .filter((s): s is NonNullable<typeof s> => Boolean(s));

        let changed = false;
        for (let i = 0; i < parsed.length; i++) {
          const p = parsed[i];
          const t = targets[i];
          if (t) {
            const newTitle = (p.title || t.title).slice(0, 120);
            const newContent = (p.content || t.content).trim();
            if (newTitle !== t.title || newContent !== t.content) {
              store.update(t.id, { title: newTitle, content: newContent });
              changed = true;
            }
          } else {
            // LLM produced more subjects than originally created: add the extras.
            store.addMany(
              [{ title: p.title, content: p.content }],
              targets[0]?.source ?? "manual"
            );
            changed = true;
          }
        }
        if (usedLlm && changed) enhanced++;

        useSyncQueue.getState().remove(task.id);
        ok++;
      } catch (err) {
        failed++;
        useSyncQueue.getState().updateTask(task.id, {
          attempts: task.attempts + 1,
          lastError: err instanceof Error ? err.message : String(err),
        });
        // Give up after 3 attempts.
        if (task.attempts + 1 >= 3) {
          useSyncQueue.getState().remove(task.id);
        }
      }
      onProgress?.({ ok, failed, enhanced });
    }
    useSyncQueue.setState({ lastProcessedAt: new Date().toISOString() });
  } finally {
    useSyncQueue.getState().setProcessing(false);
  }

  return { ok, failed, enhanced };
}
