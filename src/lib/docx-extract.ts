"use client";

let mammothReady: Promise<{
  extractRawText: (input: { arrayBuffer: ArrayBuffer }) => Promise<{
    value: string;
  }>;
}> | null = null;

/**
 * Lazily load mammoth's browser build only in the browser.
 */
function getMammoth() {
  if (!mammothReady) {
    mammothReady = import("mammoth/mammoth.browser").then((mod) => {
      // mammoth.browser is CommonJS; handle both default and namespace
      const m: any = mod;
      const lib = m.default ?? m;
      return lib as {
        extractRawText: (input: { arrayBuffer: ArrayBuffer }) => Promise<{
          value: string;
        }>;
      };
    });
  }
  return mammothReady;
}

/**
 * Extracts raw text from a .docx File entirely in the browser. No network.
 */
export async function extractDocxText(file: File): Promise<string> {
  const mammoth = await getMammoth();
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer });
  return (result?.value ?? "").trim();
}
