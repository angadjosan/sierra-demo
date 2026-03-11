import Anthropic from "@anthropic-ai/sdk";
import { redis } from "../lib/db";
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

Each Conversation object must have:
- id: valid uuid v4 string
- brand: "SiriusXM" or "Chubbies"
- createdAt: ISO 8601 date string
- turns: array of { role: "customer" | "agent", content: string } with 4-8 turns each
- outcome: "RESOLVED" or "ESCALATED"
- detectedGap: string (for ESCALATED) or null (for RESOLVED)
- category: "Technical" | "Billing" | "Cancellation" | "Order" | "Account"

Each ResolvedGap object must have:
- id: valid uuid v4 string
- conversationId: must reference an ESCALATED conversation id from the conversations array
- gapSummary: one sentence describing what knowledge was missing
- knowledgeArticle: at least 3 paragraphs of realistic policy/procedure content in markdown
- category: "Technical" | "Billing" | "Cancellation" | "Order" | "Account"
- createdAt: ISO 8601 date string
- approvedBy: "seeded"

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
    model: "claude-sonnet-4-6-20250514",
    max_tokens: 8000,
    messages: [{ role: "user", content: SEED_PROMPT }],
  });

  const raw = response.content[0].type === "text" ? response.content[0].text : "";
  const data = JSON.parse(raw) as {
    conversations: Conversation[];
    resolvedGaps: ResolvedGap[];
  };

  await redis.set("conversations", data.conversations);
  await redis.set("resolved_gaps", data.resolvedGaps);
  await redis.set("draft_articles", []);
  await markSeeded();

  console.log(
    `Seeded ${data.conversations.length} conversations, ${data.resolvedGaps.length} resolved gaps.`
  );
}

seed().catch(console.error);
