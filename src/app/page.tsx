"use client";

import * as React from "react";
import {
  Sparkles,
  BookOpen,
  Plus,
  HandHeart,
  WifiOff,
  Download,
  Share2,
  RefreshCw,
  Loader2,
  CloudOff,
} from "lucide-react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ThemeToggle } from "@/components/theme-toggle";
import { Library } from "@/components/prayer/library";
import { AddSubjects } from "@/components/prayer/add-subjects";
import { SessionPlayer } from "@/components/prayer/session-player";
import { ShareDialog } from "@/components/prayer/share-dialog";
import { usePrayerStore, useOrderedSubjects } from "@/lib/prayer-store";
import { useBackgroundSync } from "@/lib/use-background-sync";

export default function Home() {
  const subjects = useOrderedSubjects();
  const hydrated = usePrayerStore((s) => s._hydrated);
  const [tab, setTab] = React.useState<"session" | "library" | "add">("session");
  const [shareOpen, setShareOpen] = React.useState(false);

  const sync = useBackgroundSync();

  const doneCount = subjects.filter((s) => s.done).length;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-9 w-9 items-center justify-center rounded-lg text-white shadow-sm"
              style={{ background: "var(--accent-warm)" }}
            >
              <HandHeart className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <h1 className="text-base font-semibold">Veilleurs</h1>
              <p className="text-[11px] text-muted-foreground">
                Sujets de prière, un par un
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {/* Background sync indicator */}
            {sync.hydrated && sync.pendingCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={sync.processNow}
                disabled={sync.processing || !sync.online}
                className="gap-1.5 text-xs"
                title={
                  sync.online
                    ? `${sync.pendingCount} tâche(s) IA en attente — traiter maintenant`
                    : `${sync.pendingCount} tâche(s) IA en attente — se traiteront au retour du WiFi`
                }
              >
                {sync.processing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : !sync.online ? (
                  <CloudOff className="h-3.5 w-3.5 text-amber-600" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                <span className="tabular-nums">{sync.pendingCount}</span>
              </Button>
            )}

            {!sync.online && (
              <span className="hidden items-center gap-1 rounded-md bg-amber-500/15 px-2 py-1 text-[11px] font-medium text-amber-700 dark:text-amber-400 sm:flex">
                <WifiOff className="h-3.5 w-3.5" /> Hors-ligne
              </span>
            )}

            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShareOpen(true)}
              className="gap-1.5"
              disabled={subjects.length === 0}
              title="Partager mes prières"
            >
              <Share2 className="h-4 w-4" />
              <span className="hidden sm:inline">Partager</span>
            </Button>

            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
        <Tabs
          value={tab}
          onValueChange={(v) => setTab(v as typeof tab)}
          className="w-full"
        >
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="session" className="gap-1.5">
              <Sparkles className="h-4 w-4" />
              <span className="hidden sm:inline">Session</span>
            </TabsTrigger>
            <TabsTrigger value="library" className="gap-1.5">
              <BookOpen className="h-4 w-4" />
              <span className="hidden sm:inline">Bibliothèque</span>
              {subjects.length > 0 && (
                <span className="ml-0.5 rounded-full bg-muted px-1.5 text-[10px] font-medium tabular-nums">
                  {subjects.length}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="add" className="gap-1.5">
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Ajouter</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="session" className="mt-6">
            <div className="mx-auto max-w-2xl">
              <SessionPlayer onChanged={() => {}} />
            </div>
          </TabsContent>

          <TabsContent value="library" className="mt-6">
            <div className="mx-auto max-w-2xl">
              <div className="mb-3 flex justify-end">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShareOpen(true)}
                  className="gap-1.5"
                >
                  <Share2 className="h-4 w-4" /> Partager / Exporter
                </Button>
              </div>
              <Library onChanged={() => {}} />
            </div>
          </TabsContent>

          <TabsContent value="add" className="mt-6">
            <div className="mx-auto max-w-2xl">
              <AddSubjects
                onSaved={() => {
                  setTab("library");
                }}
              />
            </div>
          </TabsContent>
        </Tabs>

        {/* Offline hint on session tab when not yet installed */}
        {tab === "session" && hydrated && (
          <p className="mx-auto mt-8 max-w-2xl text-center text-xs text-muted-foreground">
            <Download className="mr-1 inline h-3 w-3" />
            Astuce : installez l'app (menu navigateur → « Installer ») pour
            prier hors-ligne à tout moment.
          </p>
        )}
      </main>

      {/* Sticky footer */}
      <footer className="mt-auto border-t bg-background">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-1 px-4 py-4 text-center text-xs text-muted-foreground sm:flex-row sm:text-left">
          <p>
            Veilleurs — importez vos sujets par la voix, un PDF ou un DOCX, et
            priez-les un par un. Données stockées sur votre appareil.
          </p>
          <p>
            {subjects.length > 0 && (
              <span className="tabular-nums">
                {doneCount}/{subjects.length} prié(s)
              </span>
            )}
          </p>
        </div>
      </footer>

      <ShareDialog open={shareOpen} onOpenChange={setShareOpen} />
    </div>
  );
}
