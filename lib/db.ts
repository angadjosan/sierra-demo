import { kv } from "@vercel/kv";
import { Conversation, ResolvedGap, DraftArticle } from "./types";

// ── Conversations ──────────────────────────────────────────────

export async function getConversations(): Promise<Conversation[]> {
  return (await kv.get<Conversation[]>("conversations")) ?? [];
}

export async function addConversation(c: Conversation): Promise<void> {
  const all = await getConversations();
  await kv.set("conversations", [...all, c]);
}

// ── Resolved Gaps ──────────────────────────────────────────────

export async function getResolvedGaps(): Promise<ResolvedGap[]> {
  return (await kv.get<ResolvedGap[]>("resolved_gaps")) ?? [];
}

export async function addResolvedGap(g: ResolvedGap): Promise<void> {
  const all = await getResolvedGaps();
  await kv.set("resolved_gaps", [...all, g]);
}

// ── Draft Articles ─────────────────────────────────────────────

export async function getDraftArticles(): Promise<DraftArticle[]> {
  return (await kv.get<DraftArticle[]>("draft_articles")) ?? [];
}

export async function addDraftArticle(d: DraftArticle): Promise<void> {
  const all = await getDraftArticles();
  await kv.set("draft_articles", [...all, d]);
}

export async function updateDraftArticle(
  id: string,
  updates: Partial<DraftArticle>
): Promise<void> {
  const all = await getDraftArticles();
  const updated = all.map((d) => (d.id === id ? { ...d, ...updates } : d));
  await kv.set("draft_articles", updated);
}

// ── Seed Guard ─────────────────────────────────────────────────

export async function isSeeded(): Promise<boolean> {
  return (await kv.get<string>("seeded")) === "true";
}

export async function markSeeded(): Promise<void> {
  await kv.set("seeded", "true");
}
