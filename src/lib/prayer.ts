import ZAI from "z-ai-web-dev-sdk";
import { heuristicSplit, type ParsedSubject } from "./split";

export type { ParsedSubject };
export { heuristicSplit };

/**
 * Builds a ZAI client from environment variables (ZAI_BASE_URL + ZAI_API_KEY),
 * used on hosts like Vercel where the file-based `.z-ai-config` isn't available.
 * Returns null to fall back to the file-based `ZAI.create()` (sandbox/dev).
 */
async function buildZai(): Promise<InstanceType<typeof ZAI> | null> {
  const baseUrl = process.env.ZAI_BASE_URL;
  const apiKey = process.env.ZAI_API_KEY;
  if (baseUrl && apiKey) {
    // Constructor accepts an explicit config object.
    return new ZAI({ baseUrl, apiKey } as ConstructorParameters<typeof ZAI>[0]);
  }
  try {
    return await ZAI.create();
  } catch {
    return null;
  }
}

/**
 * Uses the LLM to intelligently split a raw block of text (from voice, PDF or
 * DOCX) into clean, titled prayer subjects. Falls back to heuristic splitting
 * when the LLM is unavailable or returns nothing usable.
 *
 * SERVER-ONLY (imports z-ai-web-dev-sdk).
 */
export async function llmSplitSubjects(text: string): Promise<ParsedSubject[]> {
  const trimmed = text.trim();
  if (!trimmed) return [];

  // Short text -> single subject, no need to call the LLM
  if (trimmed.length < 80 && !/\n/.test(trimmed)) {
    return [{ title: trimmed.slice(0, 80), content: trimmed }];
  }

  try {
    const zai = await buildZai();
    if (!zai) {
      // No credentials configured (e.g. Vercel without ZAI_* env vars).
      return heuristicSplit(trimmed);
    }
    const system = `Tu es un assistant qui aide à organiser des sujets de prière.
À partir du texte fourni (transcription vocale, extrait de PDF ou DOCX), tu dois :
1. Identifier chaque sujet de prière distinct.
2. Résumer chaque sujet en un titre court (max 80 caractères).
3. Conserver une description / contenu clair pour chaque sujet.
4. Réponds UNIQUEMENT avec un JSON valide, sans texte autour, au format :
{"subjects":[{"title":"...","content":"..."}]}
Si le texte ne contient qu'un seul sujet, renvoie un tableau à un élément.`;

    const response = await zai.chat.completions.create({
      messages: [
        { role: "system", content: system },
        { role: "user", content: trimmed.slice(0, 8000) },
      ],
      temperature: 0.3,
    });

    const raw = (response.choices?.[0]?.message?.content ?? "").trim();
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) throw new Error("No JSON in LLM response");
    const parsed = JSON.parse(match[0]) as { subjects?: ParsedSubject[] };
    const subjects = (parsed.subjects ?? [])
      .filter((s) => s && (s.title || s.content))
      .map((s) => ({
        title: (s.title || "Sujet de prière").slice(0, 120),
        content: (s.content || s.title || "").trim(),
      }));
    if (subjects.length === 0) throw new Error("Empty subjects");
    return subjects;
  } catch (err) {
    console.error("[prayer] LLM split failed, falling back to heuristic:", err);
    return heuristicSplit(trimmed);
  }
}
