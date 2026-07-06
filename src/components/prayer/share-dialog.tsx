"use client";

import * as React from "react";
import {
  Share2,
  QrCode,
  ScanLine,
  Download,
  Upload,
  CheckSquare,
  Square,
  Send,
  X,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "sonner";
import { useOrderedSubjects } from "@/lib/prayer-store";
import {
  buildPayload,
  payloadToJsonFile,
  parsePayloadFile,
} from "@/lib/share-data";
import { QrSender } from "./qr-sender";
import { QrScanner } from "./qr-scanner";

interface ShareDialogProps {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}

export function ShareDialog({ open, onOpenChange }: ShareDialogProps) {
  const subjects = useOrderedSubjects();
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [tab, setTab] = React.useState<"send" | "receive" | "file">("send");
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  // Pre-select all when opening
  React.useEffect(() => {
    if (open) {
      setSelectedIds(subjects.map((s) => s.id));
    }
  }, [open]);

  const toggle = (id: string) =>
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  const selectAll = () => setSelectedIds(subjects.map((s) => s.id));
  const selectNone = () => setSelectedIds([]);

  const handleExport = () => {
    const selected = subjects.filter((s) => selectedIds.includes(s.id));
    if (selected.length === 0) {
      toast.error("Sélectionnez au moins un sujet à exporter");
      return;
    }
    const payload = buildPayload(selected);
    const { blob, filename } = payloadToJsonFile(payload);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success(`${selected.length} sujet(s) exporté(s)`, {
      description: filename,
    });
  };

  const handleImportFile = async (file: File) => {
    try {
      const payload = await parsePayloadFile(file);
      // Use addMany via store
      const { usePrayerStore } = await import("@/lib/prayer-store");
      const created = usePrayerStore.getState().addMany(
        payload.subjects.map((s) => ({
          title: s.title,
          content: s.content,
          source: s.source,
          durationSec: s.durationSec,
        })),
        payload.subjects[0]?.source ?? "manual"
      );
      toast.success(`${created.length} sujet(s) importé(s)`, {
        description: "Ajoutés à votre bibliothèque.",
      });
      onOpenChange(false);
    } catch (err) {
      toast.error("Import échoué", {
        description: err instanceof Error ? err.message : String(err),
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-hidden sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Share2 className="h-5 w-5" style={{ color: "var(--accent-warm)" }} />
            Partager mes prières
          </DialogTitle>
          <DialogDescription>
            Transférez vos sujets entre appareils (QR, partage natif) ou
            sauvegardez-les dans un fichier.
          </DialogDescription>
        </DialogHeader>

        <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="send" className="gap-1 text-xs sm:text-sm">
              <Send className="h-4 w-4" /> Envoyer
            </TabsTrigger>
            <TabsTrigger value="receive" className="gap-1 text-xs sm:text-sm">
              <ScanLine className="h-4 w-4" /> Recevoir
            </TabsTrigger>
            <TabsTrigger value="file" className="gap-1 text-xs sm:text-sm">
              <Download className="h-4 w-4" /> Fichier
            </TabsTrigger>
          </TabsList>

          {/* SEND / FILE share a subject selector */}
          {(tab === "send" || tab === "file") && (
            <div className="mt-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">
                  Sujets sélectionnés : {selectedIds.length}/{subjects.length}
                </span>
                <div className="flex gap-1">
                  <Button variant="ghost" size="sm" onClick={selectAll} className="h-7 text-xs">
                    Tout
                  </Button>
                  <Button variant="ghost" size="sm" onClick={selectNone} className="h-7 text-xs">
                    Aucun
                  </Button>
                </div>
              </div>
              <ScrollArea className="h-32 rounded-md border">
                <div className="p-1">
                  {subjects.length === 0 && (
                    <p className="p-3 text-center text-xs text-muted-foreground">
                      Aucun sujet dans la bibliothèque.
                    </p>
                  )}
                  {subjects.map((s) => {
                    const checked = selectedIds.includes(s.id);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => toggle(s.id)}
                        className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-muted/60"
                      >
                        {checked ? (
                          <CheckSquare
                            className="h-4 w-4 shrink-0"
                            style={{ color: "var(--accent-warm)" }}
                          />
                        ) : (
                          <Square className="h-4 w-4 shrink-0 text-muted-foreground" />
                        )}
                        <span className="truncate">{s.title}</span>
                      </button>
                    );
                  })}
                </div>
              </ScrollArea>
            </div>
          )}

          <TabsContent value="send" className="mt-3">
            <div className="rounded-lg border bg-muted/30 p-3">
              <div className="mb-2 flex items-center gap-2 text-sm font-medium">
                <QrCode className="h-4 w-4" style={{ color: "var(--accent-warm)" }} />
                Code QR à scanner
              </div>
              <QrSender selectedIds={selectedIds} />
            </div>
          </TabsContent>

          <TabsContent value="receive" className="mt-3">
            <div className="rounded-lg border bg-muted/30 p-3">
              <div className="mb-2 flex items-center gap-2 text-sm font-medium">
                <ScanLine className="h-4 w-4" style={{ color: "var(--accent-warm)" }} />
                Scanner un QR code
              </div>
              <QrScanner
                onReceived={() => {
                  onOpenChange(false);
                }}
              />
            </div>
          </TabsContent>

          <TabsContent value="file" className="mt-3 space-y-3">
            <div className="rounded-lg border bg-muted/30 p-3">
              <Button onClick={handleExport} className="w-full gap-1.5 bg-amber-600 text-white hover:bg-amber-700">
                <Download className="h-4 w-4" /> Exporter ({selectedIds.length} sujet·s)
              </Button>
            </div>
            <div className="rounded-lg border bg-muted/30 p-3">
              <Button
                variant="secondary"
                onClick={() => fileInputRef.current?.click()}
                className="w-full gap-1.5"
              >
                <Upload className="h-4 w-4" /> Importer un fichier JSON
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleImportFile(f);
                  e.target.value = "";
                }}
              />
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
