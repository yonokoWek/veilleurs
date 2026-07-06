import { NextRequest, NextResponse } from "next/server";
import { llmSplitSubjects, heuristicSplit } from "@/lib/prayer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

// POST /api/parse-subjects
// body: { text: string, useLlm?: boolean }
// -> { subjects: [{title, content}] }
export async function POST(req: NextRequest) {
  let body: { text?: string; useLlm?: boolean };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const text = (body.text || "").trim();
  if (!text) {
    return NextResponse.json({ error: "Missing text" }, { status: 400 });
  }

  const useLlm = body.useLlm !== false;
  const subjects = useLlm ? await llmSplitSubjects(text) : heuristicSplit(text);

  return NextResponse.json({ subjects });
}
