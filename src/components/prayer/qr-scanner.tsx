"use client";

import * as React from "react";
import { Html5Qrcode } from "html5-qrcode";
import { Camera, CheckCircle2, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { decodeQrScan, type SharePayload } from "@/lib/share-data";
import { usePrayerStore } from "@/lib/prayer-store";
import { toast } from "sonner";

interface QrScannerProps {
  onReceived: (count: number) => void;
}

const SCANNER_ID = "veilleurs-qr-reader";

export function QrScanner({ onReceived }: QrScannerProps) {
  const [active, setActive] = React.useState(false);
  const [received, setReceived] = React.useState(0);
  const [total, setTotal] = React.useState(0);
  const [error, setError] = React.useState<string | null>(null);
  const scannerRef = React.useRef<Html5Qrcode | null>(null);
  const accRef = React.useRef<Map<number, string>>(new Map());
  const doneRef = React.useRef(false);

  const addMany = usePrayerStore((s) => s.addMany);

  const stop = React.useCallback(async () => {
    const scanner = scannerRef.current;
    if (scanner) {
      try {
        // Prefer stop() but guard against state issues.
        if (scanner.isScanning) {
          await scanner.stop();
        }
        await scanner.clear();
      } catch {
        /* ignore */
      }
      scannerRef.current = null;
    }
    setActive(false);
  }, []);

  React.useEffect(() => {
    return () => {
      void stop();
    };
  }, [stop]);

  const start = async () => {
    setError(null);
    setReceived(0);
    setTotal(0);
    accRef.current = new Map();
    doneRef.current = false;

    try {
      const scanner = new Html5Qrcode(SCANNER_ID, {
        verbose: false,
        useBarCodeDetectorIfSupported: true,
      });
      scannerRef.current = scanner;
      await scanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (decodedText) => {
          if (doneRef.current) return;
          try {
            const result = decodeQrScan(decodedText, accRef.current);
            if (result.done) {
              doneRef.current = true;
              importPayload(result.payload);
              void stop();
            } else {
              setReceived(result.received);
              setTotal(result.total);
            }
          } catch (e) {
            setError(e instanceof Error ? e.message : "QR illisible");
          }
        },
        () => {
          // per-frame failure: ignore
        }
      );
      setActive(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? `Caméra indisponible : ${err.message}`
          : "Caméra indisponible"
      );
    }
  };

  const importPayload = (payload: SharePayload) => {
    try {
      const created = addMany(
        payload.subjects.map((s) => ({
          title: s.title,
          content: s.content,
          source: s.source,
          durationSec: s.durationSec,
        })),
        payload.subjects[0]?.source ?? "manual"
      );
      toast.success(`${created.length} sujet(s) reçu(s)`, {
        description: "Ajoutés à votre bibliothèque.",
      });
      onReceived(created.length);
    } catch (err) {
      toast.error("Import échoué", {
        description: err instanceof Error ? err.message : String(err),
      });
    }
  };

  return (
    <div className="space-y-3">
      <div
        id={SCANNER_ID}
        className="mx-auto w-full max-w-sm overflow-hidden rounded-xl border bg-black"
        style={{ minHeight: active ? 260 : 200 }}
      />

      {!active && (
        <div className="flex flex-col items-center gap-3 py-4">
          <Button onClick={start} className="gap-1.5 bg-amber-600 text-white hover:bg-amber-700">
            <Camera className="h-4 w-4" /> Activer la caméra
          </Button>
          <p className="max-w-xs text-center text-xs text-muted-foreground">
            Pointez la caméra vers le QR code affiché sur l'autre appareil.
            {total > 1 ? ` Scannez les ${total} QR l'un après l'autre.` : ""}
          </p>
        </div>
      )}

      {active && (
        <div className="flex flex-col items-center gap-2">
          {total > 0 && (
            <>
              <div className="flex items-center gap-2 text-sm">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span className="tabular-nums">
                  {received} / {total} QR scannés
                </span>
              </div>
              <Progress value={total ? (received / total) * 100 : 0} className="h-2 w-full max-w-xs" />
            </>
          )}
          {total === 0 && (
            <p className="text-sm text-muted-foreground">
              En attente d'un QR code…
            </p>
          )}
          <Button variant="outline" size="sm" onClick={stop} className="gap-1">
            <X className="h-4 w-4" /> Arrêter
          </Button>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          <X className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex items-center gap-2 rounded-md bg-muted/60 px-3 py-1.5 text-xs text-muted-foreground">
        <CheckCircle2 className="h-3.5 w-3.5" />
        <span>
          Transfert direct appareil-à-appareil, sans réseau. Les sujets sont
          ajoutés à votre bibliothèque.
        </span>
      </div>
    </div>
  );
}
