"use client";

import { useMemo } from "react";
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { get, set, del } from "idb-keyval";
import type { PrayerSource, PrayerSubject } from "./types";

/**
 * Prayer subject store, persisted in IndexedDB so the app works fully offline.
 * Replaces the previous Prisma/SQLite server-side storage.
 */

const STORAGE_KEY = "veilleurs-prayer-store";

// Zustand persist expects a StateStorage with string-only get/set/del.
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
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export interface NewSubjectInput {
  title: string;
  content: string;
  source?: PrayerSource;
  durationSec?: number;
}

interface PrayerState {
  subjects: PrayerSubject[];
  _hydrated: boolean;

  addMany: (
    items: NewSubjectInput[],
    source: PrayerSource
  ) => PrayerSubject[];
  addOne: (item: NewSubjectInput) => PrayerSubject;
  update: (id: string, patch: Partial<PrayerSubject>) => void;
  remove: (id: string) => void;
  reorder: (ids: string[]) => void;
  move: (index: number, dir: -1 | 1) => void;
  toggleDone: (id: string) => void;
  clearAll: () => void;
  setHydrated: (v: boolean) => void;
}

export const usePrayerStore = create<PrayerState>()(
  persist(
    (set, get) => ({
      subjects: [],
      _hydrated: false,

      addMany: (items, source) => {
        const baseOrder =
          get().subjects.reduce((m, s) => Math.max(m, s.order), 0) + 1;
        const now = new Date().toISOString();
        const created: PrayerSubject[] = items.map((it, i) => ({
          id: uid(),
          title: (it.title || "Sujet de prière").slice(0, 120),
          content: (it.content || it.title || "").trim(),
          source,
          durationSec: it.durationSec ?? 120,
          order: baseOrder + i,
          done: false,
          usedAt: null,
          createdAt: now,
          updatedAt: now,
        }));
        set((st) => ({ subjects: [...st.subjects, ...created] }));
        return created;
      },

      addOne: (item) => {
        const created = get().addMany([item], item.source ?? "manual")[0];
        return created;
      },

      update: (id, patch) =>
        set((st) => ({
          subjects: st.subjects.map((s) =>
            s.id === id
              ? {
                  ...s,
                  ...patch,
                  updatedAt: new Date().toISOString(),
                  usedAt:
                    patch.done === true
                      ? new Date().toISOString()
                      : patch.done === false
                      ? null
                      : s.usedAt,
                }
              : s
          ),
        })),

      remove: (id) =>
        set((st) => ({ subjects: st.subjects.filter((s) => s.id !== id) })),

      reorder: (ids) =>
        set((st) => {
          const map = new Map(st.subjects.map((s) => [s.id, s]));
          const next: PrayerSubject[] = [];
          ids.forEach((id, i) => {
            const s = map.get(id);
            if (s) next.push({ ...s, order: i + 1 });
          });
          // append any subjects not in the ids list (defensive)
          st.subjects.forEach((s) => {
            if (!ids.includes(s.id)) next.push(s);
          });
          return { subjects: next };
        }),

      move: (index, dir) => {
        const list = [...get().subjects].sort((a, b) => a.order - b.order);
        const target = index + dir;
        if (target < 0 || target >= list.length) return;
        const tmp = list[index];
        list[index] = list[target];
        list[target] = tmp;
        get().reorder(list.map((s) => s.id));
      },

      toggleDone: (id) => {
        const s = get().subjects.find((x) => x.id === id);
        if (!s) return;
        get().update(id, { done: !s.done });
      },

      clearAll: () => set({ subjects: [] }),

      setHydrated: (v) => set({ _hydrated: v }),
    }),
    {
      name: STORAGE_KEY,
      storage: createJSONStorage(() => idbStorage),
      partialize: (st) => ({ subjects: st.subjects }),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated(true);
      },
    }
  )
);

/** Selector: subjects ordered by `order` then createdAt (memoized, stable). */
export function useOrderedSubjects(): PrayerSubject[] {
  const subjects = usePrayerStore((s) => s.subjects);
  return useMemo(
    () =>
      [...subjects].sort(
        (a, b) => a.order - b.order || a.createdAt.localeCompare(b.createdAt)
      ),
    [subjects]
  );
}
