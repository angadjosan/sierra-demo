# PRD: Sierra Knowledge Gap Auto-Draft v2
**Demo for Zack Reneau-Wedeen, Head of Product @ Sierra**
**Stack: Next.js 14 + Vercel + Vercel KV (Redis) + Claude Sonnet 4.6**

---

## Problem Statement

Sierra's platform surfaces knowledge gaps — conversations where the agent failed because it lacked the right information. Today, a human reads those gaps and manually writes the fix. Customers need 10+ full-time people to do this at scale. This tool makes that one person: Claude Sonnet 4.6 auto-drafts the knowledge article, and the human approves instead of writes.

---

## Demo Narrative (What Zack Sees)

1. **Left panel:** A library of past customer support conversations, each tagged with an outcome (`RESOLVED` / `ESCALATED`) and a detected knowledge gap.
2. **Middle panel:** A library of previously resolved gaps — knowledge articles that fixed past failures.
3. **Right panel:** A brand new failing conversation. Claude Sonnet 4.6 reads the gap library and **auto-drafts a knowledge article**.
4. **Human reviewer** clicks **Approve** or **Edit + Approve**. It gets persisted to the database and joins the resolved gap library permanently.
5. The loop closes. No human wrote from scratch.

The UI makes the before/after obvious: *"Previously: 10 people writing. Now: 1 person approving."*

---

## Data Structures

All types live in `lib/types.ts`. These are the single source of truth — every API route, DB call, and UI component imports from here.

```typescript
// lib/types.ts

export type ConversationTurn = {
  role: "customer" | "agent";
  content: string;
};

export type Conversation = {
  id: string;                           // uuid v4
  brand: string;                        // e.g. "SiriusXM", "Chubbies"
  createdAt: string;                    // ISO 8601
  turns: ConversationTurn[];
  outcome: "RESOLVED" | "ESCALATED";   // ESCALATED = agent failed
  detectedGap: string | null;           // e.g. "Agent didn't know encryption key reset procedure"
  category: string;                     // e.g. "Technical", "Billing", "Cancellation"
};

export type ResolvedGap = {
  id: string;                           // uuid v4
  conversationId: string;               // which conversation triggered it
  gapSummary: string;                   // one-line: what knowledge was missing
  knowledgeArticle: string;             // the fix, in markdown
  category: string;                     // e.g. "Billing", "Technical", "Cancellation"
  createdAt: string;                    // ISO 8601
  approvedBy: "human" | "seeded";       // seeded = synthetic seed data
};

export type DraftArticle = {
  id: string;                           // uuid v4
  conversationId: string;               // the new failing conversation
  gapSummary: string;                   // gap Claude detected
  draft: string;                        // Claude's auto-drafted knowledge article (markdown)
  similarGapsUsed: string[];            // ResolvedGap ids Claude referenced
  confidence: "HIGH" | "MEDIUM" | "LOW";
  status: "PENDING" | "APPROVED" | "EDITED_APPROVED" | "REJECTED";
  humanEdit: string | null;             // populated if reviewer edited before approving
  createdAt: string;                    // ISO 8601
  resolvedAt: string | null;            // ISO 8601, populated on approval
};
```

---

## Database: Vercel KV (Redis)

### Setup
```bash
# 1. In Vercel dashboard: Storage → Create KV Database → Connect to project
# 2. These env vars are added automatically:
KV_URL=...
KV_REST_API_URL=...
KV_REST_API_TOKEN=...
KV_REST_API_READ_ONLY_TOKEN=...

npm install @vercel/kv uuid
```

### KV Schema

All collections stored as JSON arrays under simple string keys.

```
"conversations"     →  Conversation[]
"resolved_gaps"     →  ResolvedGap[]
"draft_articles"    →  DraftArticle[]
"seeded"            →  "true" | undefined   (seed guard)
```

### Database Abstraction: `lib/db.ts`

The rest of the app never calls KV directly — always goes through this layer.

```typescript
// lib/db.ts
import { kv } from "@vercel/kv";
import {
  Conversation,
  ResolvedGap,
  DraftArticle,
} from "./types";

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
```

---

## Seed Script

Runs once. Checks the `seeded` guard before writing. Call via `npm run seed` after first deploy.

```typescript
// scripts/seed.ts
import Anthropic from "@anthropic-ai/sdk";
import { kv } from "@vercel/kv";
import { v4 as uuid } from "uuid";
import { isSeeded, markSeeded } from "../lib/db";
import { Conversation, ResolvedGap } from "../lib/types";

const client = new Anthropic();

const SEED_PROMPT = `
Generate realistic synthetic customer support data for two enterprise brands: SiriusXM (satellite radio) and Chubbies (apparel).

Return a JSON object with exactly this structure:
{
  "conversations": [<10 Conversation objects>],
  "resolvedGaps": [<6 ResolvedGap objects, each linked to an ESCALATED conversation>]
}

Rules:
- 7 conversations should have outcome "ESCALATED", 3 should be "RESOLVED"
- Each ESCALATED conversation must have a detectedGap string
- Each ResolvedGap must reference a real conversationId from the conversations array
- knowledgeArticle must be at least 3 paragraphs of realistic policy/procedure content
- approvedBy must be "seeded" for all
- Use realistic, specific scenarios: encryption key resets, billing disputes, order tracking, subscription cancellations, hardware troubleshooting
- All ids must be valid uuid v4 strings
- All dates must be ISO 8601, spread over the past 30 days

Return only valid JSON. No preamble. No markdown fences.
`;

async function seed() {
  if (await isSeeded()) {
    console.log("Already seeded. Skipping.");
    return;
  }

  console.log("Generating seed data with Claude...");

  const response = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 4000,
    messages: [{ role: "user", content: SEED_PROMPT }],
  });

  const raw = response.content[0].type === "text" ? response.content[0].text : "";
  const data = JSON.parse(raw) as {
    conversations: Conversation[];
    resolvedGaps: ResolvedGap[];
  };

  await kv.set("conversations", data.conversations);
  await kv.set("resolved_gaps", data.resolvedGaps);
  await kv.set("draft_articles", []);
  await markSeeded();

  console.log(`Seeded ${data.conversations.length} conversations, ${data.resolvedGaps.length} resolved gaps.`);
}

seed().catch(console.error);
```

```json
// package.json (add this script)
{
  "scripts": {
    "seed": "tsx scripts/seed.ts"
  }
}
```

---

## API Routes

### `POST /api/generate-draft`

Reads a failing conversation + the full resolved gap library, calls Claude, writes the draft to KV.

```typescript
// app/api/generate-draft/route.ts
import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { v4 as uuid } from "uuid";
import { getResolvedGaps, addDraftArticle } from "@/lib/db";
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
    max_tokens: 1000,
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: userPrompt }],
  });

  const raw = response.content[0].type === "text" ? response.content[0].text : "{}";
  const result = JSON.parse(raw);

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
```

### `POST /api/approve-draft`

Approves a draft, optionally with a human edit. Promotes it to a ResolvedGap.

```typescript
// app/api/approve-draft/route.ts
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
```

### `POST /api/reject-draft`

```typescript
// app/api/reject-draft/route.ts
import { NextRequest, NextResponse } from "next/server";
import { updateDraftArticle } from "@/lib/db";

export async function POST(req: NextRequest) {
  const { draftId } = (await req.json()) as { draftId: string };
  await updateDraftArticle(draftId, { status: "REJECTED" });
  return NextResponse.json({ ok: true });
}
```

### `GET /api/data`

Single endpoint to load all state on page mount.

```typescript
// app/api/data/route.ts
import { NextResponse } from "next/server";
import { getConversations, getResolvedGaps, getDraftArticles } from "@/lib/db";

export async function GET() {
  const [conversations, resolvedGaps, draftArticles] = await Promise.all([
    getConversations(),
    getResolvedGaps(),
    getDraftArticles(),
  ]);
  return NextResponse.json({ conversations, resolvedGaps, draftArticles });
}
```

---

## File Structure

```
/
├── app/
│   ├── page.tsx                        # Main 3-panel UI (client component)
│   ├── layout.tsx
│   └── api/
│       ├── data/route.ts               # GET: load all state
│       ├── generate-draft/route.ts     # POST: Claude drafts a knowledge article
│       ├── approve-draft/route.ts      # POST: approve (with optional edit) → ResolvedGap
│       └── reject-draft/route.ts       # POST: reject draft
├── components/
│   ├── ConversationPanel.tsx           # Left: conversation list + detail view
│   ├── GapLibraryPanel.tsx             # Middle: resolved gaps + pending drafts
│   ├── DraftPanel.tsx                  # Right: Claude draft + approve/edit/reject
│   └── StatsBar.tsx                    # "10 people → 1 person" + live counters
├── lib/
│   ├── types.ts                        # Single source of truth for all types
│   ├── db.ts                           # All KV read/write — never call KV directly
│   └── claude.ts                       # Anthropic client singleton
├── scripts/
│   └── seed.ts                         # Run once: npm run seed
└── .env.local
    ├── ANTHROPIC_API_KEY=sk-ant-...
    ├── KV_URL=...
    ├── KV_REST_API_URL=...
    └── KV_REST_API_TOKEN=...
```

---

## UI Layout

```
┌──────────────────────────────────────────────────────────────────────┐
│  Sierra Knowledge Gap Auto-Draft                                      │
│  ● 3 gaps auto-resolved today  |  10 people writing → 1 approving   │
├─────────────────┬───────────────────────┬────────────────────────────┤
│ CONVERSATIONS   │ KNOWLEDGE GAPS        │ AUTO-DRAFT                 │
│                 │                       │                            │
│ 🔴 ESCALATED    │ ✅ Encryption reset   │ Gap Detected:              │
│ SiriusXM        │ ✅ Cancellation offer │ "Agent unaware of promo    │
│ "radio won't    │ ✅ Billing SLA        │  offer rules for 6mo subs" │
│  work after     │ ✅ Order tracking     │                            │
│  move"          │ ✅ Hardware swap      │ ────────────────────────── │
│                 │ ✅ Refund policy      │ DRAFT (Claude Sonnet 4.6): │
│ ✅ RESOLVED     │                       │                            │
│ Chubbies        │ 🟡 PENDING DRAFT  ←  │ ## Promotional Offer Rules │
│ "where is my    │    "promo offer       │ for Long-Term Subscribers  │
│  order"         │     rules"            │                            │
│                 │                       │ When a subscriber has been │
│ 🔴 ESCALATED    │                       │ active for 6+ months and   │
│ SiriusXM        │                       │ initiates a cancellation,  │
│ "cancel but     │                       │ agents are authorized to   │
│  keep music"    │                       │ offer...                   │
│                 │                       │                            │
│                 │                       │ Referenced: gap_002,       │
│                 │                       │ gap_005                    │
│                 │                       │ Confidence: HIGH           │
│                 │                       │                            │
│                 │                       │ [✓ APPROVE]                │
│                 │                       │ [✎ EDIT + APPROVE]         │
│                 │                       │ [✗ REJECT]                 │
└─────────────────┴───────────────────────┴────────────────────────────┘
```

---

## The Demo Moment

1. Page loads. 10 resolved gaps already exist in the library (seeded).
2. Point to them: *"These are what your 10 humans wrote over the past month."*
3. Click a red ESCALATED conversation: *"This came in this morning. Agent failed."*
4. Click **Generate Draft** — Claude reads the gap library, drafts a fix in ~3 seconds.
5. Click **Approve** — it joins the library permanently, persists in KV.
6. Say: *"That's the loop. One person. Approve instead of write. You could open Sierra to every company that can't staff a CX eval team today."*

---

## Environment Variables

```bash
# .env.local
ANTHROPIC_API_KEY=sk-ant-...

# Auto-populated by Vercel KV integration:
KV_URL=...
KV_REST_API_URL=...
KV_REST_API_TOKEN=...
KV_REST_API_READ_ONLY_TOKEN=...
```

---

## Deploy Checklist

```bash
# 1. Clone and install
npx create-next-app@latest sierra-knowledge-gap --typescript --tailwind --app
cd sierra-knowledge-gap
npm install @vercel/kv @anthropic-ai/sdk uuid tsx

# 2. Deploy to Vercel (creates project)
vercel deploy

# 3. In Vercel dashboard: Storage → Create KV → Connect to project

# 4. Pull env vars locally
vercel env pull .env.local

# 5. Seed the database (runs once)
npm run seed

# 6. Deploy again with seeded data
vercel deploy --prod
```

---

## Out of Scope

- Authentication / multi-user sessions
- Real Sierra API integration
- Fine-tuning (Claude Sonnet 4.6 in-context learning is sufficient)
- Multi-tenant support
- Conversation ingestion pipeline