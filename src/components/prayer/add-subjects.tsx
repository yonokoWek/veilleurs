"use client";

import * as React from "react";
import {
  Mic,
  FileText,
  Type,
  Sparkles,
  Plus,
  Trash2,
  Loader2,
  CheckCircle2,
  Wand2,
  WifiOff,
} from "lucide-react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { VoiceRecorder } from "./voice-recorder";
import { FileUploader } from "./file-uploader";
import { DurationPicker } from "./duration-picker";
import { usePrayerStore } from "@/lib/prayer-store";
import { useSyncQueue } from "@/lib/sync-queue";
import { parseSubjects } from "@/lib/parse-client";
import { isOnline, type ParsedSubject } from "@/lib/split";
import type { PrayerSource } from "@/lib/types";

interface AddSubjectsProps {
  onSaved: () => void;
}

export function AddSubjects({ onSaved }: AddSubjectsProps) {
  const addMany = usePrayerStore((s) => s.addMany);

  const [rawText, setRawText] = React.useState("");
  const [activeSource, setActiveSource] =
    React.useState<PrayerSource>("manual");
  const [durationSec, setDurationSec] = React.useState(120);
  const [parsing, setParsing] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [subjects, setSubjects] = React.useState<ParsedSubject[]>([]);
  const [lastUsedLlm, setLastUsedLlm] = React.useState<boolean | null>(null);
  const [online, setOnline] = React.useState(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );

  React.useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  const reset = () => {
    setRawText("");
    setSubjects([]);
  };

  const handleText = (text: string, source: PrayerSource) => {
    setRawText(text);
    setActiveSource(source);
    setSubjects([]);
    setLastUsedLlm(null);
  };

  const parse = async () => {
    if (!rawText.trim()) {
      toast.error("Aucun texte à analyser");
      return;
    }
    setParsing(true);
    try {
      const { subjects: list, usedLlm } = await parseSubjects(rawText, {
        useLlm: true,
      });
      setLastUsedLlm(usedLlm);
      const cleaned: ParsedSubject[] = list.map((s) => ({
        title: s.title || "Sujet de prière",
        content: s.content || s.title || "",
      }));
      if (cleaned.length === 0) {
        toast.error("Aucun sujet détecté");
      } else {
        setSubjects(cleaned);
        toast.success(`${cleaned.length} sujet(s) détecté(s)`, {
          description: usedLlm
            ? "Découpage intelligent (IA)"
            : "Découpage automatique (hors-ligne)",
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erreur inconnue";
      toast.error("Analyse échouée", { description: msg });
    } finally {
      setParsing(false);
    }
  };

  const save = () => {
    const finalSubjects =
      subjects.length > 0
        ? subjects
        : rawText.trim()
        ? [{ title: rawText.trim().slice(0, 80), content: rawText.trim() }]
        : [];
    if (finalSubjects.length === 0) {
      toast.error("Rien à enregistrer");
      return;
    }
    setSaving(true);
    try {
      const created = addMany(
        finalSubjects.map((s) => ({
          title: s.title,
          content: s.content,
          durationSec,
        })),
        activeSource
      );

      // If subjects were split heuristically (offline or LLM unavailable) or
      // saved without any analysis, enqueue a background task to refine/split
      // them via the LLM once online.
      const shouldEnqueue =
        rawText.trim().length > 0 && lastUsedLlm !== true;
      if (shouldEnqueue) {
        useSyncQueue.getState().enqueue({
          type: "llm-enhance",
          rawText: rawText.trim(),
          subjectIds: created.map((s) => s.id),
        });
        toast.success(`${created.length} sujet(s) ajouté(s)`, {
          description: online
            ? "Amélioration IA programmée en arrière-plan."
            : "Amélioration IA programmée au retour du WiFi.",
        });
      } else {
        toast.success(`${created.length} sujet(s) ajouté(s) à la bibliothèque`, {
          description: online ? undefined : "Enregistré hors-ligne sur cet appareil.",
        });
      }
      reset();
      setLastUsedLlm(null);
      onSaved();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erreur inconnue";
      toast.error("Enregistrement échoué", { description: msg });
    } finally {
      setSaving(false);
    }
  };

  const updateSubject = (i: number, patch: Partial<ParsedSubject>) => {
    setSubjects((prev) =>
      prev.map((s, idx) => (idx === i ? { ...s, ...patch } : s))
    );
  };
  const removeSubject = (i: number) => {
    setSubjects((prev) => prev.filter((_, idx) => idx !== i));
  };
  const addSubject = () => {
    setSubjects((prev) => [...prev, { title: "Nouveau sujet", content: "" }]);
  };

  return (
    <div className="space-y-5">
      {!online && (
        <div className="flex items-center gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-300">
          <WifiOff className="h-4 w-4" />
          <span>
            Hors-ligne — la reconnaissance vocale, l'extraction de fichiers et
            l'enregistrement fonctionnent sur cet appareil. Le découpage
            intelligent (IA) utilisera le mode automatique.
          </span>
        </div>
      )}

      <Tabs
        defaultValue="voice"
        onValueChange={(v) => setActiveSource(v as PrayerSource)}
      >
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="voice" className="gap-1.5">
            <Mic className="h-4 w-4" /> Voix
          </TabsTrigger>
          <TabsTrigger value="pdf" className="gap-1.5">
            <FileText className="h-4 w-4" /> PDF / DOCX
          </TabsTrigger>
          <TabsTrigger value="manual" className="gap-1.5">
            <Type className="h-4 w-4" /> Texte
          </TabsTrigger>
        </TabsList>

        <TabsContent value="voice" className="mt-4">
          <div className="rounded-xl border bg-card p-4">
            <VoiceRecorder onTranscribed={(t) => handleText(t, "voice")} />
          </div>
        </TabsContent>

        <TabsContent value="pdf" className="mt-4">
          <div className="rounded-xl border bg-card p-4">
            <FileUploader onExtracted={(t) => handleText(t, "pdf")} />
          </div>
        </TabsContent>

        <TabsContent value="manual" className="mt-4">
          <div className="rounded-xl border bg-card p-4">
            <Label htmlFor="manual-text" className="mb-2 block">
              Saisissez vos sujets de prière
            </Label>
            <Textarea
              id="manual-text"
              value={rawText}
              onChange={(e) => {
                setRawText(e.target.value);
                setSubjects([]);
                setActiveSource("manual");
              }}
              placeholder={`Un sujet par paragraphe, par exemple :\n\nPour ma famille, la santé et l'unité.\nPour les amis en difficulté.\nPour la paix dans le monde.`}
              className="min-h-[180px] resize-y"
            />
          </div>
        </TabsContent>
      </Tabs>

      {rawText && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-semibold">Texte récupéré</h3>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Label htmlFor="dur" className="text-xs text-muted-foreground">
                  Durée / sujet
                </Label>
                <DurationPicker
                  id="dur"
                  value={durationSec}
                  onChange={(v) => setDurationSec(v)}
                />
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={parse}
                disabled={parsing}
              >
                {parsing ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                ) : (
                  <Wand2 className="mr-1.5 h-4 w-4" />
                )}
                Analyser{online ? " (IA)" : " (auto)"}
              </Button>
            </div>
          </div>
          <Textarea
            value={rawText}
            onChange={(e) => {
              setRawText(e.target.value);
              setSubjects([]);
            }}
            className="min-h-[140px] resize-y font-mono text-sm"
          />
        </div>
      )}

      {subjects.length > 0 && (
        <div className="space-y-3 rounded-xl border bg-muted/30 p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-amber-600" />
              <h3 className="text-sm font-semibold">
                Aperçu des sujets détectés
              </h3>
              <Badge variant="secondary">{subjects.length}</Badge>
            </div>
            <Button variant="ghost" size="sm" onClick={addSubject} className="gap-1">
              <Plus className="h-4 w-4" /> Ajouter
            </Button>
          </div>
          <div className="max-h-80 space-y-3 overflow-y-auto thin-scroll pr-1">
            {subjects.map((s, i) => (
              <div key={i} className="space-y-2 rounded-lg border bg-card p-3">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-xs font-medium text-amber-700 dark:text-amber-400">
                    {i + 1}
                  </span>
                  <Input
                    value={s.title}
                    onChange={(e) =>
                      updateSubject(i, { title: e.target.value })
                    }
                    className="h-8 flex-1 font-medium"
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-muted-foreground hover:text-destructive"
                    onClick={() => removeSubject(i)}
                    aria-label="Supprimer ce sujet"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
                <Textarea
                  value={s.content}
                  onChange={(e) =>
                    updateSubject(i, { content: e.target.value })
                  }
                  className="min-h-[60px] resize-y text-sm"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button
          variant="ghost"
          onClick={reset}
          disabled={saving || (!rawText && subjects.length === 0)}
        >
          Réinitialiser
        </Button>
        <Button
          onClick={save}
          disabled={saving || (!rawText.trim() && subjects.length === 0)}
          className="gap-1.5 bg-amber-600 text-white hover:bg-amber-700"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <CheckCircle2 className="h-4 w-4" />
          )}
          Enregistrer dans la bibliothèque
        </Button>
      </div>
    </div>
  );
}
