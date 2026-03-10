import { NextRequest, NextResponse } from "next/server";
import { v4 as uuid } from "uuid";
import {
  updateDraftArticle,
  getDraftArticles,
  addResolvedGap,
} from "@/lib/db";
import { ResolvedGap } from "@/lib/types";

export async function POST(req: NextRequest) {
  const { draftId, humanEdit } = (await req.json()) as {
    draftId: string;
    humanEdit?: string;
  };

  const drafts = await getDraftArticles();
  const draft = drafts.find((d) => d.id === draftId);
  if (!draft) return NextResponse.json({ error: "Draft not found" }, { status: 404 });

  const finalArticle = humanEdit ?? draft.draft;
  const status = humanEdit ? "EDITED_APPROVED" : "APPROVED";

  await updateDraftArticle(draftId, {
    status,
    humanEdit: humanEdit ?? null,
    resolvedAt: new Date().toISOString(),
  });

  const resolvedGap: ResolvedGap = {
    id: uuid(),
    conversationId: draft.conversationId,
    gapSummary: draft.gapSummary,
    knowledgeArticle: finalArticle,
    category: "General",
    createdAt: new Date().toISOString(),
    approvedBy: "human",
  };

  await addResolvedGap(resolvedGap);

  return NextResponse.json(resolvedGap);
}
