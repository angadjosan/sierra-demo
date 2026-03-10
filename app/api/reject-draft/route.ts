import { NextRequest, NextResponse } from "next/server";
import { updateDraftArticle } from "@/lib/db";

export async function POST(req: NextRequest) {
  const { draftId } = (await req.json()) as { draftId: string };
  await updateDraftArticle(draftId, { status: "REJECTED" });
  return NextResponse.json({ ok: true });
}
