"use client";

import * as React from "react";
import { Upload, FileText, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { extractPdfText } from "@/lib/pdf-extract";
import { extractDocxText } from "@/lib/docx-extract";

interface FileUploaderProps {
  onExtracted: (text: string, fileName: string) => void;
}

type Status = "idle" | "uploading";

export function FileUploader({ onExtracted }: FileUploaderProps) {
  const [status, setStatus] = React.useState<Status>("idle");
  const [dragOver, setDragOver] = React.useState(false);
  const [fileName, setFileName] = React.useState<string | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const handleFile = async (file: File) => {
    const name = file.name.toLowerCase();
    const isPdf = name.endsWith(".pdf") || file.type === "application/pdf";
    const isDocx =
      name.endsWith(".docx") ||
      file.type ===
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    const isDoc = name.endsWith(".doc");

    if (!isPdf && !isDocx && !isDoc) {
      toast.error("Format non supporté", {
        description: "Choisissez un fichier .pdf ou .docx",
      });
      return;
    }
    if (isDoc) {
      toast.error("Le format .doc (ancien Word) n'est pas supporté", {
        description: "Convertissez le fichier en .docx ou .pdf.",
      });
      return;
    }

    setFileName(file.name);
    setStatus("uploading");
    try {
      const text = isPdf
        ? await extractPdfText(file)
        : await extractDocxText(file);

      if (!text || !text.trim()) {
        throw new Error("Aucun texte trouvé dans le fichier");
      }
      onExtracted(text, file.name);
      toast.success("Texte extrait", {
        description: `${text.length} caractères récupérés.`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erreur inconnue";
      toast.error("Extraction échouée", { description: msg });
      setFileName(null);
    } finally {
      setStatus("idle");
    }
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  return (
    <div className="space-y-3">
      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        className={`flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-8 text-center transition ${
          dragOver
            ? "border-amber-500 bg-amber-500/5"
            : "border-border hover:border-amber-500/60 hover:bg-muted/40"
        }`}
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400">
          {status === "uploading" ? (
            <Loader2 className="h-6 w-6 animate-spin" />
          ) : (
            <Upload className="h-6 w-6" />
          )}
        </div>
        <div>
          <p className="text-sm font-medium">
            {status === "uploading"
              ? "Extraction du texte…"
              : "Glissez un fichier ici ou cliquez pour parcourir"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Formats acceptés : PDF, DOCX · traitement local hors-ligne
          </p>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f);
            e.target.value = "";
          }}
        />
      </div>

      {fileName && (
        <div className="flex items-center justify-between gap-2 rounded-md border bg-muted/40 px-3 py-2 text-sm">
          <span className="flex items-center gap-2 truncate">
            <FileText className="h-4 w-4 shrink-0 text-amber-600" />
            <span className="truncate">{fileName}</span>
          </span>
          <button
            type="button"
            aria-label="Retirer le fichier"
            onClick={() => setFileName(null)}
            className="text-muted-foreground hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
