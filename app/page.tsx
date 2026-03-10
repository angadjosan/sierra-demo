"use client";

import { useState, useEffect, useCallback } from "react";
import { Conversation, ResolvedGap, DraftArticle } from "@/lib/types";
import StatsBar from "@/components/StatsBar";
import ConversationPanel from "@/components/ConversationPanel";
import GapLibraryPanel from "@/components/GapLibraryPanel";
import DraftPanel from "@/components/DraftPanel";

export default function Home() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [resolvedGaps, setResolvedGaps] = useState<ResolvedGap[]>([]);
  const [draftArticles, setDraftArticles] = useState<DraftArticle[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    const res = await fetch("/api/data");
    const data = await res.json();
    setConversations(data.conversations);
    setResolvedGaps(data.resolvedGaps);
    setDraftArticles(data.draftArticles);
  }, []);

  useEffect(() => {
    fetchData().finally(() => setLoading(false));
  }, [fetchData]);

  const selectedConversation = conversations.find((c) => c.id === selectedId) ?? null;

  async function handleGenerate(conversation: Conversation) {
    setGenerating(true);
    try {
      const res = await fetch("/api/generate-draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversation }),
      });
      const draft: DraftArticle = await res.json();
      setDraftArticles((prev) => [...prev, draft]);
    } finally {
      setGenerating(false);
    }
  }

  async function handleApprove(draftId: string, humanEdit?: string) {
    const res = await fetch("/api/approve-draft", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ draftId, humanEdit }),
    });
    const newGap: ResolvedGap = await res.json();
    setResolvedGaps((prev) => [...prev, newGap]);
    setDraftArticles((prev) =>
      prev.map((d) =>
        d.id === draftId
          ? {
              ...d,
              status: (humanEdit ? "EDITED_APPROVED" : "APPROVED") as DraftArticle["status"],
              humanEdit: humanEdit ?? null,
              resolvedAt: new Date().toISOString(),
            }
          : d
      )
    );
  }

  async function handleReject(draftId: string) {
    await fetch("/api/reject-draft", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ draftId }),
    });
    setDraftArticles((prev) =>
      prev.map((d) => (d.id === draftId ? { ...d, status: "REJECTED" as const } : d))
    );
  }

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-950">
        <div className="text-center">
          <div className="h-8 w-8 border-2 border-blue-400 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-gray-400 text-sm">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col">
      <StatsBar resolvedGaps={resolvedGaps} draftArticles={draftArticles} />

      <div className="flex-1 grid grid-cols-3 divide-x divide-gray-800 overflow-hidden">
        <ConversationPanel
          conversations={conversations}
          selectedId={selectedId}
          onSelect={(c) => setSelectedId(c ? c.id : null)}
        />
        <GapLibraryPanel
          resolvedGaps={resolvedGaps}
          draftArticles={draftArticles}
        />
        <DraftPanel
          selectedConversation={selectedConversation}
          draftArticles={draftArticles}
          onGenerate={handleGenerate}
          onApprove={handleApprove}
          onReject={handleReject}
          generating={generating}
        />
      </div>
    </div>
  );
}
