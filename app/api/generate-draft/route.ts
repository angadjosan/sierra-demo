import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { v4 as uuid } from "uuid";
import { getResolvedGaps, addDraftArticle, checkRateLimit } from "@/lib/db";
import { Conversation, DraftArticle } from "@/lib/types";

const client = new Anthropic();

const SYSTEM_PROMPT = `
You are a knowledge management assistant for an enterprise AI customer service platform.
Analyze a failed customer support conversation, identify what knowledge the agent was missing,
and draft a knowledge base article that would have resolved the issue.

You will receive:
1. A conversation that was escalated to a human (the agent failed)
2. A library of previously resolved gaps with their knowledge articles — use these as references

Your output must be a JSON object with exactly these fields:
{
  "gapSummary": "one sentence — what knowledge was missing",
  "draft": "full markdown knowledge article (minimum 3 paragraphs)",
  "similarGapsUsed": ["id1", "id2"],
  "confidence": "HIGH" | "MEDIUM" | "LOW"
}

Return only valid JSON. No preamble. No markdown fences.
`;

export async function POST(req: NextRequest) {
  const { allowed, remaining } = await checkRateLimit();
  if (!allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Max 10 drafts per hour." },
      { status: 429, headers: { "X-RateLimit-Remaining": "0" } }
    );
  }

  const { conversation } = (await req.json()) as { conversation: Conversation };

  const resolvedGaps = await getResolvedGaps();

  const userPrompt = `
FAILING CONVERSATION:
${JSON.stringify(conversation.turns, null, 2)}

DETECTED GAP: ${conversation.detectedGap}

RESOLVED GAP LIBRARY:
${JSON.stringify(
  resolvedGaps.map((g) => ({
    id: g.id,
    gapSummary: g.gapSummary,
    category: g.category,
    knowledgeArticle: g.knowledgeArticle,
  })),
  null,
  2
)}

Draft a knowledge article that would have prevented this escalation.
`;

  const response = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 4096,
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: userPrompt }],
  });

  let raw = response.content[0].type === "text" ? response.content[0].text : "{}";
  // Strip markdown fences if present
  raw = raw.replace(/^```(?:json)?\s*\n?/i, "").replace(/\n?```\s*$/i, "");
  let result;
  try {
    result = JSON.parse(raw);
  } catch {
    // If JSON is truncated, attempt to salvage by closing open strings/braces
    const patched = raw.replace(/,\s*$/, "") + '"}';
    try {
      result = JSON.parse(patched);
    } catch {
      result = {
        gapSummary: "Unable to parse AI response",
        draft: raw,
        similarGapsUsed: [],
        confidence: "LOW",
      };
    }
  }

  const draft: DraftArticle = {
    id: uuid(),
    conversationId: conversation.id,
    gapSummary: result.gapSummary,
    draft: result.draft,
    similarGapsUsed: result.similarGapsUsed,
    confidence: result.confidence,
    status: "PENDING",
    humanEdit: null,
    createdAt: new Date().toISOString(),
    resolvedAt: null,
  };

  await addDraftArticle(draft);

  return NextResponse.json(draft);
}
