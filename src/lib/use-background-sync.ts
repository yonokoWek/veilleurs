"use client";

import * as React from "react";
import { toast } from "sonner";
import { useSyncQueue, processQueue } from "@/lib/sync-queue";
import { isOnline } from "@/lib/split";

/**
 * Drives the background sync queue:
 * - processes pending tasks when the app comes online
 * - processes once on mount if online + tasks pending
 * - exposes the pending count + a manual "process now" trigger
 */
export function useBackgroundSync() {
  const tasks = useSyncQueue((s) => s.tasks);
  const processing = useSyncQueue((s) => s.processing);
  const hydrated = useSyncQueue((s) => s._hydrated);
  const [online, setOnline] = React.useState(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );

  const run = React.useCallback(async (silent = false) => {
    if (!isOnline()) return;
    const before = useSyncQueue.getState().tasks.length;
    if (before === 0) return;
    const { ok, enhanced } = await processQueue();
    if (!silent && ok > 0) {
      toast.success("Synchronisation en arrière-plan", {
        description:
          enhanced > 0
            ? `${ok} sujet(s) amélioré(s) par l'IA.`
            : `${ok} tâche(s) traitée(s).`,
      });
    }
  }, []);

  React.useEffect(() => {
    const on = () => {
      setOnline(true);
      // small delay to let connection settle
      setTimeout(() => run(), 800);
    };
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    // On mount, if already online and tasks exist, process.
    if (isOnline() && useSyncQueue.getState().tasks.length > 0) {
      const t = setTimeout(() => run(true), 1500);
      return () => {
        clearTimeout(t);
        window.removeEventListener("online", on);
        window.removeEventListener("offline", off);
      };
    }
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, [run]);

  return {
    pendingCount: tasks.length,
    processing,
    online,
    hydrated,
    processNow: () => run(false),
  };
}
