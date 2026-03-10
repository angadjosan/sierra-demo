export type ConversationTurn = {
  role: "customer" | "agent";
  content: string;
};

export type Conversation = {
  id: string;
  brand: string;
  createdAt: string;
  turns: ConversationTurn[];
  outcome: "RESOLVED" | "ESCALATED";
  detectedGap: string | null;
  category: string;
};

export type ResolvedGap = {
  id: string;
  conversationId: string;
  gapSummary: string;
  knowledgeArticle: string;
  category: string;
  createdAt: string;
  approvedBy: "human" | "seeded";
};

export type DraftArticle = {
  id: string;
  conversationId: string;
  gapSummary: string;
  draft: string;
  similarGapsUsed: string[];
  confidence: "HIGH" | "MEDIUM" | "LOW";
  status: "PENDING" | "APPROVED" | "EDITED_APPROVED" | "REJECTED";
  humanEdit: string | null;
  createdAt: string;
  resolvedAt: string | null;
};
