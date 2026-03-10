import { NextResponse } from "next/server";
import { getConversations, getResolvedGaps, getDraftArticles } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const [conversations, resolvedGaps, draftArticles] = await Promise.all([
    getConversations(),
    getResolvedGaps(),
    getDraftArticles(),
  ]);
  return NextResponse.json({ conversations, resolvedGaps, draftArticles });
}
