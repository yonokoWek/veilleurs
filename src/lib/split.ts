// Client-safe (no server SDK) heuristic splitter for prayer subjects.
// Used both in the browser (offline) and as a fallback for the server LLM path.

export interface ParsedSubject {
  title: string;
  content: string;
}

/**
 * Splits raw text into prayer subjects by paragraphs / bullet / numbered items.
 * Fully offline, no network calls.
 */
export function heuristicSplit(text: string): ParsedSubject[] {
  const cleaned = text.replace(/\r\n/g, "\n").trim();
  if (!cleaned) return [];

  const lines = cleaned.split("\n");
  const blocks: ParsedSubject[] = [];
  let current: string[] = [];

  const flush = () => {
    const block = current.join("\n").trim();
    if (block) {
      const firstLine = block.split("\n")[0].trim();
      blocks.push({
        title: firstLine.slice(0, 80) || "Sujet de prière",
        content: block,
      });
    }
    current = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    const isBullet = /^\s*([-*•‣◦]|\d+[.)])\s+/.test(line);
    const isBlank = line.trim() === "";

    if (isBlank) {
      flush();
    } else if (isBullet && current.length > 0) {
      // start a new block on a bullet if previous block exists
      flush();
      current.push(line.replace(/^\s*([-*•‣◦]|\d+[.)])\s+/, ""));
    } else {
      current.push(line.replace(/^\s*([-*•‣◦]|\d+[.)])\s+/, ""));
    }
  }
  flush();

  return blocks;
}

/**
 * Quick check: is the browser online right now?
 */
export function isOnline(): boolean {
  if (typeof navigator === "undefined") return true;
  return navigator.onLine !== false;
}
