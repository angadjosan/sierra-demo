import { config } from "dotenv";
config({ path: ".env.local" });

import Anthropic from "@anthropic-ai/sdk";
import { v4 as uuid } from "uuid";
import { getRedis } from "../lib/db";
import { Conversation, ResolvedGap, DraftArticle } from "../lib/types";

const client = new Anthropic();

// ── All data is SiriusXM ─────────────────────────────────────────

const conversations: Conversation[] = [
  // ── ESCALATED: no existing resolved gap (these are the demo moments) ──
  {
    id: "c-esc-001",
    brand: "SiriusXM",
    createdAt: "2026-03-10T09:14:00Z",
    outcome: "ESCALATED",
    category: "Technical",
    detectedGap: "Agent didn't know the encryption key reset procedure for SXM-400 receivers after a firmware update",
    turns: [
      { role: "customer", content: "Hi, I just updated the firmware on my SXM-400 and now it says 'Encryption Key Error' and won't play any channels." },
      { role: "agent", content: "I'm sorry to hear that! Let me look into this for you. Can you try turning the receiver off and back on?" },
      { role: "customer", content: "Already tried that three times. Same error every time." },
      { role: "agent", content: "I understand how frustrating that must be. Let me check if there's a known issue with the latest firmware." },
      { role: "customer", content: "I've been a subscriber for 8 years. I just need this fixed." },
      { role: "agent", content: "I appreciate your loyalty. Unfortunately, I'm not finding specific steps for this error after a firmware update. Let me transfer you to our advanced technical support team who can help resolve this." },
      { role: "customer", content: "Seriously? You can't just tell me how to reset it?" },
      { role: "agent", content: "I want to make sure you get the right help. I'm escalating this to a specialist now." },
    ],
  },
  {
    id: "c-esc-002",
    brand: "SiriusXM",
    createdAt: "2026-03-09T14:32:00Z",
    outcome: "ESCALATED",
    category: "Billing",
    detectedGap: "Agent was unaware of the loyalty discount program for subscribers with 5+ years of continuous service",
    turns: [
      { role: "customer", content: "I'm looking at my bill and I'm paying $24.99/month. My neighbor has the same plan for $14.99. What's going on?" },
      { role: "agent", content: "I'd be happy to review your account. Let me pull up your billing details." },
      { role: "customer", content: "I've been with you guys since 2019. Seven years. Shouldn't I be getting a better rate?" },
      { role: "agent", content: "I can see your account history. The $24.99 is our standard Select plan rate. Your neighbor may be on a promotional offer." },
      { role: "customer", content: "So you're telling me new customers get better deals than someone who's been loyal for 7 years? That doesn't seem right." },
      { role: "agent", content: "I understand your frustration. I can offer you a 3-month promotional rate of $9.99/month, but after that it would return to $24.99." },
      { role: "customer", content: "That's not what I'm asking for. I want a permanent loyalty rate. Let me speak to someone who can actually help." },
      { role: "agent", content: "I'll transfer you to our retention team who may have additional options available." },
    ],
  },
  {
    id: "c-esc-003",
    brand: "SiriusXM",
    createdAt: "2026-03-08T11:05:00Z",
    outcome: "ESCALATED",
    category: "Cancellation",
    detectedGap: "Agent didn't know about the 'Pause & Save' program that allows subscribers to freeze their account for up to 6 months instead of canceling",
    turns: [
      { role: "customer", content: "I need to cancel my subscription. I'm going to be traveling abroad for a few months and won't be using it." },
      { role: "agent", content: "I'm sorry to hear you'd like to cancel. Before we proceed, may I ask what channels you listen to most?" },
      { role: "customer", content: "That's not really relevant. I just won't be in the country. Is there a way to just pause it?" },
      { role: "agent", content: "Unfortunately, I can only process a full cancellation. You're welcome to resubscribe when you return." },
      { role: "customer", content: "But I'll lose my rate, right? I'm on a legacy plan at $17.99." },
      { role: "agent", content: "That's correct — if you cancel and resubscribe, you would be on our current pricing which starts at $24.99/month." },
      { role: "customer", content: "That's ridiculous. Other services let you pause. I want to talk to a manager." },
      { role: "agent", content: "I understand. Let me connect you with a supervisor who can explore additional options." },
    ],
  },
  {
    id: "c-esc-004",
    brand: "SiriusXM",
    createdAt: "2026-03-07T16:48:00Z",
    outcome: "ESCALATED",
    category: "Technical",
    detectedGap: "Agent was not trained on the vehicle transfer process when a subscriber sells their car but wants to keep their subscription on a new vehicle",
    turns: [
      { role: "customer", content: "I just sold my 2021 Honda Accord and bought a 2025 Toyota Camry. How do I move my SiriusXM to the new car?" },
      { role: "agent", content: "Congratulations on the new car! I can help you set up a new subscription for your Toyota." },
      { role: "customer", content: "I don't want a new subscription. I want to transfer my existing one. I'm on the All Access plan with the streaming bundle." },
      { role: "agent", content: "I see your current plan. For a new vehicle, we would need to set up a new account and subscription." },
      { role: "customer", content: "But I've heard you can transfer it. I don't want to lose my grandfathered rate or my listening history." },
      { role: "agent", content: "Let me check on that for you... I'm not finding a direct transfer option in our system. I want to make sure this is handled correctly, so let me get you to our specialized team." },
    ],
  },
  {
    id: "c-esc-005",
    brand: "SiriusXM",
    createdAt: "2026-03-06T08:22:00Z",
    outcome: "ESCALATED",
    category: "Account",
    detectedGap: "Agent didn't know how to handle multi-device family plan setup when one device is a vehicle and others are streaming-only",
    turns: [
      { role: "customer", content: "I want to add my wife and two kids to my account. I have SiriusXM in my truck, and they just want to use the app on their phones." },
      { role: "agent", content: "Great! I can help you with that. Our streaming plans start at $10.99/month per device." },
      { role: "customer", content: "Wait, so I'd be paying almost $60/month total? There's no family plan?" },
      { role: "agent", content: "Your current All Access plan at $29.99/month does include streaming for one device. For additional devices, each would need a separate subscription." },
      { role: "customer", content: "Every other streaming service has a family plan. Spotify, Apple Music — they all do it for like $16. You're telling me there's no equivalent?" },
      { role: "agent", content: "I understand the comparison. Let me see if we have any multi-device options... I'm not seeing a specific family bundle in our current offerings. Let me connect you with someone who can look into custom plan options." },
    ],
  },

  // ── ESCALATED: has a matching resolved gap already (shows the library working) ──
  {
    id: "c-esc-006",
    brand: "SiriusXM",
    createdAt: "2026-02-20T13:15:00Z",
    outcome: "ESCALATED",
    category: "Billing",
    detectedGap: "Agent didn't know how to process a partial refund for service interruption during a satellite outage",
    turns: [
      { role: "customer", content: "There was a satellite outage in my area for 10 days last month. I want a credit on my bill." },
      { role: "agent", content: "I apologize for the inconvenience. Let me check if there was a reported outage in your area." },
      { role: "customer", content: "ZIP code 75201. It was all over the forums. Tons of people affected." },
      { role: "agent", content: "I can confirm there was a service disruption in your area. However, I'm not sure what our policy is for credits during outages. Let me transfer you." },
    ],
  },
  {
    id: "c-esc-007",
    brand: "SiriusXM",
    createdAt: "2026-02-18T10:40:00Z",
    outcome: "ESCALATED",
    category: "Technical",
    detectedGap: "Agent didn't know the signal refresh procedure for vehicles that have been in underground parking for extended periods",
    turns: [
      { role: "customer", content: "My SiriusXM has been showing 'No Signal' for two days. I park in an underground garage at work." },
      { role: "agent", content: "I'm sorry about that. Have you tried driving to an open area with clear sky visibility?" },
      { role: "customer", content: "Yes, I drove for 30 minutes on the highway yesterday. Still nothing." },
      { role: "agent", content: "That's unusual. It should have reconnected. I'm going to need to escalate this to our technical team for a signal refresh." },
    ],
  },

  // ── RESOLVED: shows the system working ──
  {
    id: "c-res-001",
    brand: "SiriusXM",
    createdAt: "2026-03-09T10:22:00Z",
    outcome: "RESOLVED",
    category: "Billing",
    detectedGap: null,
    turns: [
      { role: "customer", content: "Can you explain the charges on my last bill? I see two line items I don't recognize." },
      { role: "agent", content: "Of course! Let me pull up your billing statement. I can see a $4.99 charge for the Music & Entertainment Royalty Fee and a $2.53 charge for the U.S. Music Royalty Fee. These are standard regulatory fees applied to all plans." },
      { role: "customer", content: "Oh okay, so those are normal? They're not add-ons I accidentally signed up for?" },
      { role: "agent", content: "Correct — these are mandatory fees similar to what you'd see on a phone bill. They're not optional add-ons and you haven't been signed up for anything extra. Is there anything else I can help with?" },
      { role: "customer", content: "Nope, that clears it up. Thanks!" },
    ],
  },
  {
    id: "c-res-002",
    brand: "SiriusXM",
    createdAt: "2026-03-07T15:45:00Z",
    outcome: "RESOLVED",
    category: "Technical",
    detectedGap: null,
    turns: [
      { role: "customer", content: "How do I get SiriusXM on my Sonos speaker at home?" },
      { role: "agent", content: "Great question! Since you have an All Access plan, streaming to Sonos is included. Open your Sonos app, go to Settings > Services & Voice > Add a Service, and select SiriusXM. Then log in with your SiriusXM credentials." },
      { role: "customer", content: "Found it! It's asking me to link my account. Is that the same login as the SiriusXM app?" },
      { role: "agent", content: "Yes, use the same email and password you use for the SiriusXM app or website. Once linked, all your favorite channels will be available through Sonos." },
      { role: "customer", content: "Perfect, it's working. Thanks!" },
    ],
  },
  {
    id: "c-res-003",
    brand: "SiriusXM",
    createdAt: "2026-03-05T09:10:00Z",
    outcome: "RESOLVED",
    category: "Account",
    detectedGap: null,
    turns: [
      { role: "customer", content: "I need to update the email address on my account." },
      { role: "agent", content: "I can help with that. For security, can you verify the last 4 digits of the credit card on file?" },
      { role: "customer", content: "4821." },
      { role: "agent", content: "Verified. What would you like to change your email to?" },
      { role: "customer", content: "Please change it to sarah.martinez@gmail.com" },
      { role: "agent", content: "Done! Your email has been updated. You'll receive a confirmation at your new address within a few minutes. Is there anything else?" },
      { role: "customer", content: "That's all, thanks!" },
    ],
  },
];

const resolvedGaps: ResolvedGap[] = [
  {
    id: "rg-001",
    conversationId: "c-esc-006",
    gapSummary: "Agents lacked the procedure for issuing partial refund credits during confirmed satellite outages",
    knowledgeArticle: `## Service Outage Credit Policy

### When to Issue Credits
When a customer reports a service interruption that matches a confirmed outage in our system, agents are authorized to issue prorated credits without supervisor approval.

### Credit Calculation
Credits are calculated as: (monthly subscription rate ÷ 30) × number of affected days. For example, a customer on the $24.99/month plan experiencing a 10-day outage would receive an $8.33 credit. The credit should be applied to the next billing cycle, not issued as a refund.

### Verification Steps
1. Confirm the outage in the Service Status Dashboard using the customer's ZIP code
2. Verify the dates overlap with the customer's reported interruption
3. Apply the prorated credit using billing code OUT-CREDIT
4. Send confirmation email to customer with credit amount and affected dates

### Important Notes
- Credits over $50 require supervisor approval
- If the customer has already been credited for the same outage, do not issue a duplicate
- Customers on trial or promotional plans receive credits at their current rate, not the standard rate`,
    category: "Billing",
    createdAt: "2026-02-21T09:00:00Z",
    approvedBy: "seeded",
  },
  {
    id: "rg-002",
    conversationId: "c-esc-007",
    gapSummary: "Agents didn't know how to perform a remote signal refresh for vehicles that lost satellite lock",
    knowledgeArticle: `## Signal Refresh Procedure for Lost Satellite Lock

### Overview
When a vehicle's SiriusXM receiver loses satellite lock (common after extended underground parking, battery disconnection, or severe weather), a remote signal refresh can restore service without a technician visit.

### When to Use
- Customer reports "No Signal" or "Acquiring Signal" for more than 30 minutes in an open area
- Customer recently had their vehicle in underground parking, a covered structure, or an area with heavy tree cover for an extended period
- Standard troubleshooting (power cycle, check antenna) has not resolved the issue

### Refresh Steps
1. Navigate to Account Tools > Signal Refresh in the agent dashboard
2. Enter the customer's Radio ID (found under Settings > Radio Info on the receiver, or in their account profile)
3. Click "Send Refresh Signal" — the system will send a targeted activation signal
4. Instruct the customer to keep their vehicle in an open area with the radio ON and tuned to channel 184 (the refresh channel) for 5-10 minutes
5. The receiver should display "Refresh Signal Received" and automatically return to their last channel

### If Refresh Fails
After two failed refresh attempts, escalate to Tier 2 Technical Support with ticket code SIG-REFRESH-FAIL. Do not attempt more than two refreshes as it may indicate a hardware issue.`,
    category: "Technical",
    createdAt: "2026-02-19T14:30:00Z",
    approvedBy: "seeded",
  },
  {
    id: "rg-003",
    conversationId: "c-esc-006",
    gapSummary: "Agents were not trained on the promotional rate matching policy for long-term subscribers",
    knowledgeArticle: `## Promotional Rate Matching — Long-Term Subscriber Policy

### Eligibility
Subscribers with 3+ years of continuous service are eligible for rate matching when they identify a lower publicly available promotional rate. This policy exists to retain valuable long-term customers.

### How to Apply
1. Verify the customer's account tenure (3+ years continuous, no gaps > 30 days)
2. Confirm the promotional rate they've referenced is currently active on siriusxm.com or was active within the past 30 days
3. Apply the promotional rate for a 12-month term using retention code LOYAL-MATCH
4. Set a calendar reminder for the customer that the rate will renew at standard pricing after 12 months
5. Note the interaction in the account with the specific promotion matched

### Limitations
- Can only be applied once per 12-month period
- Does not stack with other active promotions
- The matched rate applies to the base plan only, not add-ons or fees
- If the customer is already on a promotional rate, the lower of the two rates applies`,
    category: "Billing",
    createdAt: "2026-02-15T11:00:00Z",
    approvedBy: "seeded",
  },
  {
    id: "rg-004",
    conversationId: "c-esc-007",
    gapSummary: "Agents lacked knowledge of the SXM-300 series antenna troubleshooting steps for intermittent signal loss",
    knowledgeArticle: `## SXM-300 Series Antenna Troubleshooting

### Common Symptoms
- Intermittent audio dropouts lasting 2-10 seconds
- "Check Antenna" message on display
- Signal works on some channels but not others

### Diagnostic Steps
1. **Visual Inspection**: Ask the customer to check if the magnetic antenna on their roof is still properly seated. It should be centered on the roof with no obstructions within 6 inches.
2. **Cable Check**: Have the customer verify the antenna cable running from the roof to the receiver is not pinched, bent sharply, or damaged where it enters the vehicle.
3. **Channel Test**: Ask the customer to tune to channel 0 (zero). If they can hear the preview channel clearly, the issue is likely signal-related, not hardware. If channel 0 is also affected, it may be an antenna or receiver issue.

### Resolution
- If the antenna is physically damaged or the cable is compromised, offer a free replacement antenna (part SXM-ANT-300R) shipped within 3-5 business days
- If the issue is signal-related, perform a signal refresh (see Signal Refresh Procedure)
- For persistent issues after antenna replacement, schedule a callback with Tier 2 Hardware Support`,
    category: "Technical",
    createdAt: "2026-02-12T16:45:00Z",
    approvedBy: "seeded",
  },
  {
    id: "rg-005",
    conversationId: "c-esc-006",
    gapSummary: "Agents didn't know how to process plan downgrades while preserving promotional pricing",
    knowledgeArticle: `## Plan Downgrade with Promotional Rate Preservation

### Policy
When a customer on a promotional rate requests a plan downgrade, agents should preserve the proportional discount rather than moving them to standard pricing on the lower tier.

### Calculation
If a customer is paying 40% below standard on their current plan, the downgraded plan should also reflect a 40% discount. Example: Customer on All Access ($29.99 standard) paying $17.99 (40% off) wants to downgrade to Select ($17.99 standard) — their new rate should be $10.79.

### Process
1. Calculate the customer's current discount percentage
2. Apply the same percentage to the target plan's standard rate
3. Use billing code DOWNGRADE-PROMO to apply the adjusted rate
4. The promotional term carries over — if they had 6 months remaining on their promo, the downgraded rate also lasts 6 months
5. Document the calculation in the account notes

### Notes
- This policy only applies to customers who initiated the downgrade (not system-initiated changes)
- If the calculated rate is below $4.99/month, apply $4.99 as the floor rate
- Customers can only downgrade once per 6-month period under this policy`,
    category: "Billing",
    createdAt: "2026-02-08T10:20:00Z",
    approvedBy: "seeded",
  },
  {
    id: "rg-006",
    conversationId: "c-esc-007",
    gapSummary: "Agents were unaware of the complimentary 30-day streaming extension offered during vehicle service appointments",
    knowledgeArticle: `## Complimentary Streaming During Vehicle Service

### Policy
When a subscriber's vehicle is at a dealership or authorized service center for repairs lasting more than 3 business days, SiriusXM offers a complimentary 30-day streaming-only extension so the customer can continue listening on their phone or computer.

### Eligibility
- Active subscription on the vehicle being serviced
- Repair or service duration of 3+ business days (customer's statement is sufficient — no dealership verification required)
- One complimentary extension per 12-month period

### How to Activate
1. Verify the customer's active vehicle subscription
2. Navigate to Account Tools > Temporary Streaming Access
3. Enter the customer's account and select "Vehicle Service — 30 Day Streaming"
4. The streaming access activates immediately on all linked devices
5. Send confirmation email with start and end dates

### Important
- This does not affect the customer's vehicle subscription — both remain active simultaneously
- If the customer does not already have streaming credentials, help them create a SiriusXM online account
- The 30-day extension does not auto-renew`,
    category: "Account",
    createdAt: "2026-02-05T13:10:00Z",
    approvedBy: "seeded",
  },
];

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

async function generateDraft(
  conversation: Conversation,
  gaps: ResolvedGap[]
): Promise<DraftArticle> {
  console.log(`  Generating draft for ${conversation.id} (${conversation.category})...`);

  const userPrompt = `
FAILING CONVERSATION:
${JSON.stringify(conversation.turns, null, 2)}

DETECTED GAP: ${conversation.detectedGap}

RESOLVED GAP LIBRARY:
${JSON.stringify(
  gaps.map((g) => ({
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
  raw = raw.replace(/^```(?:json)?\s*\n?/i, "").replace(/\n?```\s*$/i, "");
  let result;
  try {
    result = JSON.parse(raw);
  } catch {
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

  return {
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
}

async function seed() {
  const redis = getRedis();

  console.log("Seeding SiriusXM demo data...");

  // Find escalated conversations that don't have a resolved gap (need drafts)
  const resolvedConversationIds = new Set(resolvedGaps.map((g) => g.conversationId));
  const needsDraft = conversations.filter(
    (c) => c.outcome === "ESCALATED" && !resolvedConversationIds.has(c.id)
  );

  console.log(`Generating ${needsDraft.length} drafts via Claude...`);
  const draftArticles: DraftArticle[] = [];
  for (const conv of needsDraft) {
    const draft = await generateDraft(conv, resolvedGaps);
    draftArticles.push(draft);
    console.log(`  ✓ ${conv.id}: ${draft.confidence} confidence`);
  }

  await redis.set("conversations", conversations);
  await redis.set("resolved_gaps", resolvedGaps);
  await redis.set("draft_articles", draftArticles);
  await redis.set("seeded", "true");

  console.log(
    `\nSeeded ${conversations.length} conversations (${conversations.filter((c) => c.outcome === "ESCALATED").length} escalated, ${conversations.filter((c) => c.outcome === "RESOLVED").length} resolved), ${resolvedGaps.length} resolved gaps, and ${draftArticles.length} draft articles.`
  );
}

seed().catch(console.error);
