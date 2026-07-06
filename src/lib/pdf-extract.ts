"use client";

import type * as PdfjsType from "pdfjs-dist";

let pdfjsReady: Promise<typeof PdfjsType> | null = null;

/**
 * Lazily load pdf.js only in the browser (avoids SSR evaluating DOMMatrix).
 * The worker is served from /public so extraction works fully offline.
 */
async function getPdfjs(): Promise<typeof PdfjsType> {
  if (!pdfjsReady) {
    pdfjsReady = import("pdfjs-dist").then((lib) => {
      lib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
      return lib as unknown as typeof PdfjsType;
    });
  }
  return pdfjsReady;
}

/**
 * Extracts text from a PDF File entirely in the browser. No network needed.
 */
export async function extractPdfText(file: File): Promise<string> {
  const pdfjsLib = await getPdfjs();
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;

  let fullText = "";
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const strings = content.items
      .map((it) => ("str" in it ? (it as { str: string }).str : ""))
      .filter(Boolean);
    fullText += strings.join(" ") + "\n\n";
  }

  await pdf.cleanup();
  return fullText.trim();
}
