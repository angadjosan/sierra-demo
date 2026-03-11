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

// ── Rate Limiting ─────────────────────────────────────────────

const RATE_LIMIT_MAX = 10; // max Claude calls per window
const RATE_LIMIT_WINDOW = 60 * 60; // 1 hour in seconds

export async function checkRateLimit(): Promise<{ allowed: boolean; remaining: number }> {
  const key = "rate_limit:generate";
  const current = (await kv.get<number>(key)) ?? 0;
  if (current >= RATE_LIMIT_MAX) {
    return { allowed: false, remaining: 0 };
  }
  await kv.set(key, current + 1, { ex: RATE_LIMIT_WINDOW });
  return { allowed: true, remaining: RATE_LIMIT_MAX - current - 1 };
}

// ── Seed Guard ─────────────────────────────────────────────────

export async function isSeeded(): Promise<boolean> {
  return (await kv.get<string>("seeded")) === "true";
}

export async function markSeeded(): Promise<void> {
  await kv.set("seeded", "true");
}
