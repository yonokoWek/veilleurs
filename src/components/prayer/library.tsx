"use client";

import * as React from "react";
import {
  Trash2,
  Pencil,
  Clock,
  Mic,
  FileText,
  Type,
  CheckCircle2,
  ArrowUp,
  ArrowDown,
  Inbox,
  BookOpen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { usePrayerStore, useOrderedSubjects } from "@/lib/prayer-store";
import type { PrayerSource, PrayerSubject } from "@/lib/types";
import { DurationPicker } from "./duration-picker";

interface LibraryProps {
  onChanged: () => void;
}

const SOURCE_META: Record<
  PrayerSource,
  { label: string; icon: React.ElementType }
> = {
  manual: { label: "Texte", icon: Type },
  voice: { label: "Voix", icon: Mic },
  pdf: { label: "PDF", icon: FileText },
  docx: { label: "DOCX", icon: FileText },
};

function formatDuration(sec: number) {
  sec = Math.max(0, Math.round(sec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) {
    if (s) return `${h}h ${m}min ${s}s`;
    return m ? `${h}h ${m}min` : `${h}h`;
  }
  if (sec < 60) return `${sec}s`;
  return s ? `${m}min ${s}s` : `${m}min`;
}

export function Library({ onChanged }: LibraryProps) {
  const subjects = useOrderedSubjects();
  const hydrated = usePrayerStore((s) => s._hydrated);
  const update = usePrayerStore((s) => s.update);
  const remove = usePrayerStore((s) => s.remove);
  const move = usePrayerStore((s) => s.move);
  const toggleDone = usePrayerStore((s) => s.toggleDone);
  const clearAll = usePrayerStore((s) => s.clearAll);

  const [editing, setEditing] = React.useState<PrayerSubject | null>(null);

  const patch = (id: string, p: Partial<PrayerSubject>) => {
    update(id, p);
    onChanged();
  };
  const doRemove = (id: string) => {
    remove(id);
    toast.success("Sujet supprimé");
    onChanged();
  };
  const doMove = (index: number, dir: -1 | 1) => {
    move(index, dir);
    onChanged();
  };
  const doClear = () => {
    clearAll();
    toast.success("Bibliothèque vidée");
    onChanged();
  };

  const saveEdit = () => {
    if (!editing) return;
    patch(editing.id, {
      title: editing.title,
      content: editing.content,
      durationSec: editing.durationSec,
    });
    setEditing(null);
  };

  if (!hydrated) {
    return (
      <div className="flex h-64 items-center justify-center text-muted-foreground">
        Chargement…
      </div>
    );
  }

  if (subjects.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed py-16 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-muted">
          <Inbox className="h-7 w-7 text-muted-foreground" />
        </div>
        <div>
          <p className="font-medium">Bibliothèque vide</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Ajoutez vos sujets de prière par la voix, un PDF ou un DOCX.
          </p>
        </div>
      </div>
    );
  }

  const doneCount = subjects.filter((s) => s.done).length;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <BookOpen className="h-4 w-4" />
          <span>
            {subjects.length} sujet(s) · {doneCount} prié(s)
          </span>
        </div>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5 text-muted-foreground"
            >
              <Trash2 className="h-4 w-4" /> Tout effacer
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Vider la bibliothèque ?</AlertDialogTitle>
              <AlertDialogDescription>
                Tous les sujets de prière seront définitivement supprimés de cet
                appareil.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Annuler</AlertDialogCancel>
              <AlertDialogAction
                onClick={doClear}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                Tout effacer
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>

      <div className="max-h-[460px] space-y-2 overflow-y-auto thin-scroll pr-1">
        {subjects.map((s, i) => {
          const meta = SOURCE_META[s.source] ?? SOURCE_META.manual;
          const Icon = meta.icon;
          return (
            <div
              key={s.id}
              className={`flex items-start gap-3 rounded-lg border bg-card p-3 transition ${
                s.done ? "opacity-60" : ""
              }`}
            >
              <div className="flex flex-col items-center gap-1 pt-0.5">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  disabled={i === 0}
                  onClick={() => doMove(i, -1)}
                  aria-label="Monter"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </Button>
                <span className="text-xs font-medium text-muted-foreground">
                  {i + 1}
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  disabled={i === subjects.length - 1}
                  onClick={() => doMove(i, 1)}
                  aria-label="Descendre"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </Button>
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p
                    className={`font-medium leading-tight ${
                      s.done ? "line-through" : ""
                    }`}
                  >
                    {s.title}
                  </p>
                  <Badge variant="outline" className="gap-1 py-0 text-[10px]">
                    <Icon className="h-3 w-3" /> {meta.label}
                  </Badge>
                  <Badge variant="secondary" className="gap-1 py-0 text-[10px]">
                    <Clock className="h-3 w-3" /> {formatDuration(s.durationSec)}
                  </Badge>
                </div>
                {s.content && (
                  <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                    {s.content}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-0.5">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => toggleDone(s.id)}
                  aria-label={s.done ? "Marquer non prié" : "Marquer prié"}
                  title={s.done ? "Marquer non prié" : "Marquer prié"}
                >
                  <CheckCircle2
                    className={`h-4 w-4 ${
                      s.done ? "text-emerald-600" : "text-muted-foreground"
                    }`}
                  />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => setEditing(s)}
                  aria-label="Modifier"
                >
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-muted-foreground hover:text-destructive"
                  onClick={() => doRemove(s.id)}
                  aria-label="Supprimer"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Modifier le sujet</DialogTitle>
            <DialogDescription>
              Ajustez le titre, le contenu et la durée de prière.
            </DialogDescription>
          </DialogHeader>
          {editing && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="edit-title">Titre</Label>
                <Input
                  id="edit-title"
                  value={editing.title}
                  onChange={(e) =>
                    setEditing({ ...editing, title: e.target.value })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-content">Contenu</Label>
                <Textarea
                  id="edit-content"
                  value={editing.content}
                  onChange={(e) =>
                    setEditing({ ...editing, content: e.target.value })
                  }
                  className="min-h-[120px]"
                />
              </div>
              <div className="space-y-2">
                <Label>Durée de prière</Label>
                <DurationPicker
                  value={editing.durationSec}
                  onChange={(v) => setEditing({ ...editing, durationSec: v })}
                  size="md"
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditing(null)}>
              Annuler
            </Button>
            <Button
              onClick={saveEdit}
              className="bg-amber-600 text-white hover:bg-amber-700"
            >
              Enregistrer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
