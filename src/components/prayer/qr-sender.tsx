"use client";

import * as React from "react";
import QRCode from "qrcode";
import { Share2, ChevronLeft, ChevronRight, Loader2, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useOrderedSubjects, usePrayerStore } from "@/lib/prayer-store";
import { buildPayload, encodeToQrSegments, webSharePayload, canWebShareFiles, type SharePayload } from "@/lib/share-data";
import { toast } from "sonner";

interface QrSenderProps {
  selectedIds: string[];
}

export function QrSender({ selectedIds }: QrSenderProps) {
  const allSubjects = useOrderedSubjects();
  const [segments, setSegments] = React.useState<string[]>([]);
  const [current, setCurrent] = React.useState(0);
  const [rendering, setRendering] = React.useState(false);
  const [dataUrl, setDataUrl] = React.useState<string | null>(null);
  const [webShareOk, setWebShareOk] = React.useState(false);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);

  const selected = React.useMemo(
    () => allSubjects.filter((s) => selectedIds.includes(s.id)),
    [allSubjects, selectedIds]
  );

  React.useEffect(() => {
    canWebShareFiles().then(setWebShareOk);
  }, []);

  // Build segments when selection changes
  React.useEffect(() => {
    if (selected.length === 0) {
      setSegments([]);
      return;
    }
    const payload = buildPayload(selected);
    const segs = encodeToQrSegments(payload);
    setSegments(segs);
    setCurrent(0);
  }, [selected]);

  // Render current segment to canvas
  React.useEffect(() => {
    if (!segments[current] || !canvasRef.current) {
      setDataUrl(null);
      return;
    }
    let cancelled = false;
    setRendering(true);
    const text = segments[current];
    QRCode.toCanvas(
      canvasRef.current,
      text,
      {
        errorCorrectionLevel: "L",
        margin: 2,
        width: 320,
        color: { dark: "#0f172a", light: "#ffffff" },
      },
      (err) => {
        if (cancelled) return;
        setRendering(false);
        if (err) {
          toast.error("Génération du QR échouée", {
            description: err.message,
          });
        }
      }
    );
    return () => {
      cancelled = true;
    };
  }, [segments, current]);

  const handleWebShare = async () => {
    if (selected.length === 0) {
      toast.error("Sélectionnez au moins un sujet");
      return;
    }
    try {
      const payload = buildPayload(selected);
      const ok = await webSharePayload(payload);
      if (!ok) {
        toast.error("Partage natif indisponible", {
          description: "Utilisez le QR code ou l'export fichier.",
        });
      }
    } catch (err) {
      // user cancellation throws AbortError — ignore
      if ((err as Error)?.name !== "AbortError") {
        toast.error("Partage échoué", {
          description: err instanceof Error ? err.message : String(err),
        });
      }
    }
  };

  if (selected.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-10 text-center text-sm text-muted-foreground">
        <Smartphone className="h-8 w-8 opacity-50" />
        <p>Sélectionnez des sujets dans la liste pour générer un QR code.</p>
      </div>
    );
  }

  const total = segments.length;
  const isMulti = total > 1;

  return (
    <div className="space-y-4">
      <div className="flex flex-col items-center gap-3">
        <div className="rounded-xl border bg-white p-3 shadow-sm">
          <canvas ref={canvasRef} className="h-[280px] w-[280px]" />
          {rendering && (
            <div className="flex items-center justify-center gap-2 py-2 text-xs text-muted-foreground">
              <Loader2 className="h-3 w-3 animate-spin" /> Génération…
            </div>
          )}
        </div>

        <div className="text-center">
          <p className="text-sm font-medium">
            {selected.length} sujet(s) · {isMulti ? `${current + 1}/${total} QR` : "1 QR"}
          </p>
          {isMulti ? (
            <p className="mt-1 text-xs text-muted-foreground">
              L'appareil de réception doit scanner les {total} QR codes
              l'un après l'autre.
            </p>
          ) : (
            <p className="mt-1 text-xs text-muted-foreground">
              L'autre personne scanne ce QR code avec la fonction « Recevoir ».
            </p>
          )}
        </div>

        {isMulti && (
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrent((c) => Math.max(0, c - 1))}
              disabled={current === 0}
              className="gap-1"
            >
              <ChevronLeft className="h-4 w-4" /> Précédent
            </Button>
            <span className="text-sm font-medium tabular-nums">
              {current + 1} / {total}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrent((c) => Math.min(total - 1, c + 1))}
              disabled={current === total - 1}
              className="gap-1"
            >
              Suivant <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        )}
      </div>

      {webShareOk && (
        <Button
          onClick={handleWebShare}
          variant="secondary"
          className="w-full gap-1.5"
        >
          <Share2 className="h-4 w-4" />
          Partager via l'appareil (Quick Share / AirDrop…)
        </Button>
      )}
    </div>
  );
}

/** convenience export for the dialog */
export function _payloadOf(ids: string[]): SharePayload | null {
  const store = usePrayerStore.getState();
  const subjects = store.subjects.filter((s) => ids.includes(s.id));
  if (subjects.length === 0) return null;
  return buildPayload(subjects);
}
