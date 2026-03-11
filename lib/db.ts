import { Redis } from "@upstash/redis";
import { Conversation, ResolvedGap, DraftArticle } from "./types";

let _redis: Redis | null = null;

export function getRedis(): Redis {
  if (!_redis) {
    _redis = new Redis({
      url: process.env.KV_REST_API_URL!,
      token: process.env.KV_REST_API_TOKEN!,
    });
  }
  return _redis;
}

// ── Conversations ──────────────────────────────────────────────

export async function getConversations(): Promise<Conversation[]> {
  return (await getRedis().get<Conversation[]>("conversations")) ?? [];
}

export async function addConversation(c: Conversation): Promise<void> {
  const all = await getConversations();
  await getRedis().set("conversations", [...all, c]);
}

// ── Resolved Gaps ──────────────────────────────────────────────

export async function getResolvedGaps(): Promise<ResolvedGap[]> {
  return (await getRedis().get<ResolvedGap[]>("resolved_gaps")) ?? [];
}

export async function addResolvedGap(g: ResolvedGap): Promise<void> {
  const all = await getResolvedGaps();
  await getRedis().set("resolved_gaps", [...all, g]);
}

// ── Draft Articles ─────────────────────────────────────────────

export async function getDraftArticles(): Promise<DraftArticle[]> {
  return (await getRedis().get<DraftArticle[]>("draft_articles")) ?? [];
}

export async function addDraftArticle(d: DraftArticle): Promise<void> {
  const all = await getDraftArticles();
  await getRedis().set("draft_articles", [...all, d]);
}

export async function updateDraftArticle(
  id: string,
  updates: Partial<DraftArticle>
): Promise<void> {
  const all = await getDraftArticles();
  const updated = all.map((d) => (d.id === id ? { ...d, ...updates } : d));
  await getRedis().set("draft_articles", updated);
}

// ── Rate Limiting ─────────────────────────────────────────────

const RATE_LIMIT_MAX = 10; // max Claude calls per window
const RATE_LIMIT_WINDOW = 60 * 60; // 1 hour in seconds

export async function checkRateLimit(): Promise<{ allowed: boolean; remaining: number }> {
  const key = "rate_limit:generate";
  const current = (await getRedis().get<number>(key)) ?? 0;
  if (current >= RATE_LIMIT_MAX) {
    return { allowed: false, remaining: 0 };
  }
  await getRedis().set(key, current + 1, { ex: RATE_LIMIT_WINDOW });
  return { allowed: true, remaining: RATE_LIMIT_MAX - current - 1 };
}

// ── Seed Guard ─────────────────────────────────────────────────

export async function isSeeded(): Promise<boolean> {
  return (await getRedis().get<string>("seeded")) === "true";
}

export async function markSeeded(): Promise<void> {
  await getRedis().set("seeded", "true");
}
