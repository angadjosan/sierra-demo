"use client";

import { useState, useEffect, useCallback } from "react";
import { Conversation, ResolvedGap, DraftArticle } from "@/lib/types";

type View = "queue" | "detail" | "knowledge";

export default function Home() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [resolvedGaps, setResolvedGaps] = useState<ResolvedGap[]>([]);
  const [draftArticles, setDraftArticles] = useState<DraftArticle[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<View>("queue");
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState("");
  const [expandedGapId, setExpandedGapId] = useState<string | null>(null);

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

  const selected = conversations.find((c) => c.id === selectedId) ?? null;
  const draft = selected
    ? draftArticles.find(
        (d) => d.conversationId === selected.id && d.status === "PENDING"
      )
    : null;
  const alreadyResolved = selected
    ? draftArticles.some(
        (d) =>
          d.conversationId === selected.id &&
          (d.status === "APPROVED" || d.status === "EDITED_APPROVED")
      )
    : false;

  const escalated = conversations.filter((c) => c.outcome === "ESCALATED");
  const needsAttention = escalated.filter(
    (c) =>
      !draftArticles.some(
        (d) =>
          d.conversationId === c.id &&
          (d.status === "APPROVED" || d.status === "EDITED_APPROVED")
      )
  );

  function selectConversation(c: Conversation) {
    setSelectedId(c.id);
    setView("detail");
    setEditing(false);
    setEditText("");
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
    setEditing(false);
    setEditText("");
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
      <div className="h-screen flex items-center justify-center bg-[#0a0a0f]">
        <div className="h-6 w-6 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-[#0a0a0f] text-gray-100">
      {/* ── Top Bar ── */}
      <header className="shrink-0 border-b border-white/[0.06] bg-[#0f0f17] px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-lg bg-indigo-500/20 flex items-center justify-center">
              <span className="text-indigo-400 text-sm font-bold">S</span>
            </div>
            <div>
              <h1 className="text-base font-semibold text-white tracking-tight">
                Knowledge Gap Auto-Draft
              </h1>
              <p className="text-xs text-gray-500">SiriusXM &middot; Powered by Claude</p>
            </div>
          </div>

          <div className="flex items-center gap-5 text-xs text-gray-400">
            <div className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
              <span><span className="text-white font-medium">{needsAttention.length}</span> needs review</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              <span><span className="text-white font-medium">{resolvedGaps.length}</span> resolved</span>
            </div>
            <div className="bg-white/[0.04] rounded-full px-3 py-1 text-[11px]">
              <span className="text-gray-500 line-through">10 people writing</span>
              <span className="text-gray-400"> → </span>
              <span className="text-emerald-400 font-medium">1 approving</span>
            </div>
          </div>
        </div>
      </header>

      {/* ── Nav Tabs ── */}
      <nav className="shrink-0 border-b border-white/[0.06] bg-[#0f0f17]">
        <div className="max-w-7xl mx-auto px-6 flex gap-1">
          <button
            onClick={() => { setView("queue"); setSelectedId(null); }}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              view !== "knowledge"
                ? "border-indigo-400 text-white"
                : "border-transparent text-gray-500 hover:text-gray-300"
            }`}
          >
            Review Queue
            {needsAttention.length > 0 && (
              <span className="ml-2 bg-red-500/20 text-red-400 text-[11px] font-medium px-1.5 py-0.5 rounded-full">
                {needsAttention.length}
              </span>
            )}
          </button>
          <button
            onClick={() => { setView("knowledge"); setSelectedId(null); }}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              view === "knowledge"
                ? "border-indigo-400 text-white"
                : "border-transparent text-gray-500 hover:text-gray-300"
            }`}
          >
            Knowledge Base
            <span className="ml-2 text-[11px] text-gray-600">{resolvedGaps.length}</span>
          </button>
        </div>
      </nav>

      {/* ── Main Content ── */}
      <main className="flex-1 overflow-hidden">
        <div className="max-w-7xl mx-auto h-full">
          {/* ── Queue View ── */}
          {view === "queue" && (
            <div className="h-full overflow-y-auto px-6 py-6">
              <div className="mb-6">
                <h2 className="text-lg font-semibold text-white">Escalated Conversations</h2>
                <p className="text-sm text-gray-500 mt-1">
                  Conversations where the agent lacked knowledge. Click to review Claude's auto-drafted fix.
                </p>
              </div>

              <div className="space-y-2">
                {needsAttention.length === 0 && (
                  <div className="text-center py-16">
                    <div className="text-3xl mb-3 opacity-40">✓</div>
                    <p className="text-gray-500">All gaps resolved. Queue is clear.</p>
                  </div>
                )}
                {needsAttention
                  .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
                  .map((c) => (
                    <button
                      key={c.id}
                      onClick={() => selectConversation(c)}
                      className="w-full text-left bg-white/[0.02] hover:bg-white/[0.05] border border-white/[0.06] rounded-xl px-5 py-4 transition-all group"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2.5 mb-2">
                            <span className="shrink-0 h-2 w-2 rounded-full bg-red-400" />
                            <span className="text-xs font-medium text-red-400/80 uppercase tracking-wide">
                              {c.category}
                            </span>
                            <span className="text-[11px] text-gray-600">
                              {new Date(c.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                            </span>
                          </div>
                          <p className="text-sm text-gray-300 mb-2 line-clamp-1">
                            {c.turns[0]?.content}
                          </p>
                          <div className="bg-amber-500/[0.07] border border-amber-500/10 rounded-lg px-3 py-2">
                            <p className="text-xs text-amber-300/80 leading-relaxed">
                              <span className="text-amber-400/60 font-medium">Gap: </span>
                              {c.detectedGap}
                            </p>
                          </div>
                        </div>
                        <div className="shrink-0 text-gray-600 group-hover:text-gray-400 transition-colors pt-1">
                          <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M6 4l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                        </div>
                      </div>
                    </button>
                  ))}
              </div>

              {/* Resolved conversations below */}
              {conversations.filter((c) => c.outcome === "RESOLVED").length > 0 && (
                <div className="mt-10">
                  <h3 className="text-sm font-medium text-gray-500 mb-3">Resolved Conversations</h3>
                  <div className="space-y-2">
                    {conversations
                      .filter((c) => c.outcome === "RESOLVED")
                      .map((c) => (
                        <div
                          key={c.id}
                          className="bg-white/[0.01] border border-white/[0.04] rounded-xl px-5 py-3 opacity-50"
                        >
                          <div className="flex items-center gap-2.5 mb-1">
                            <span className="h-2 w-2 rounded-full bg-emerald-400/60" />
                            <span className="text-xs text-gray-500">{c.category}</span>
                          </div>
                          <p className="text-sm text-gray-500 line-clamp-1">{c.turns[0]?.content}</p>
                        </div>
                      ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── Detail View ── */}
          {view === "detail" && selected && (
            <div className="h-full flex divide-x divide-white/[0.06]">
              {/* Left: Conversation */}
              <div className="w-1/2 flex flex-col h-full">
                <div className="shrink-0 px-6 py-4 border-b border-white/[0.06]">
                  <button
                    onClick={() => { setView("queue"); setSelectedId(null); }}
                    className="text-xs text-gray-500 hover:text-gray-300 transition-colors mb-3 flex items-center gap-1"
                  >
                    <svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M10 4l-4 4 4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                    Back to queue
                  </button>
                  <div className="flex items-center gap-2.5 mb-2">
                    <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${
                      selected.outcome === "ESCALATED"
                        ? "bg-red-500/15 text-red-400"
                        : "bg-emerald-500/15 text-emerald-400"
                    }`}>
                      {selected.outcome}
                    </span>
                    <span className="text-xs text-gray-500">{selected.category}</span>
                    <span className="text-[11px] text-gray-600">
                      {new Date(selected.createdAt).toLocaleDateString("en-US", {
                        month: "short", day: "numeric", hour: "numeric", minute: "2-digit"
                      })}
                    </span>
                  </div>
                  {selected.detectedGap && (
                    <div className="bg-amber-500/[0.07] border border-amber-500/10 rounded-lg px-3 py-2">
                      <p className="text-xs text-amber-300/80">
                        <span className="text-amber-400/60 font-medium">Gap: </span>
                        {selected.detectedGap}
                      </p>
                    </div>
                  )}
                </div>
                <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
                  {selected.turns.map((turn, i) => (
                    <div key={i} className={`flex ${turn.role === "customer" ? "justify-start" : "justify-end"}`}>
                      <div className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                        turn.role === "customer"
                          ? "bg-white/[0.04] rounded-tl-md"
                          : "bg-indigo-500/10 rounded-tr-md"
                      }`}>
                        <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wide mb-1.5">
                          {turn.role === "customer" ? "Customer" : "AI Agent"}
                        </p>
                        <p className="text-sm text-gray-300 leading-relaxed">{turn.content}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right: Auto-Draft */}
              <div className="w-1/2 flex flex-col h-full">
                <div className="shrink-0 px-6 py-4 border-b border-white/[0.06]">
                  <div className="flex items-center gap-2">
                    <div className="h-5 w-5 rounded bg-indigo-500/20 flex items-center justify-center">
                      <span className="text-indigo-400 text-[10px] font-bold">AI</span>
                    </div>
                    <h3 className="text-sm font-medium text-white">Auto-Drafted Knowledge Article</h3>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    Claude analyzed the conversation and drafted this fix
                  </p>
                </div>

                <div className="flex-1 overflow-y-auto px-6 py-4">
                  {alreadyResolved && (
                    <div className="flex flex-col items-center justify-center h-full text-center">
                      <div className="h-10 w-10 rounded-full bg-emerald-500/10 flex items-center justify-center mb-3">
                        <svg width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M6 10l3 3 5-6" stroke="#34d399" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                      </div>
                      <p className="text-sm text-emerald-400">Article approved & published</p>
                      <p className="text-xs text-gray-600 mt-1">This gap has been resolved in the knowledge base</p>
                    </div>
                  )}

                  {draft && !alreadyResolved && (
                    <div className="space-y-4">
                      <div className="flex items-center gap-2">
                        <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${
                          draft.confidence === "HIGH"
                            ? "bg-emerald-500/15 text-emerald-400"
                            : draft.confidence === "MEDIUM"
                            ? "bg-amber-500/15 text-amber-400"
                            : "bg-red-500/15 text-red-400"
                        }`}>
                          {draft.confidence} confidence
                        </span>
                        {draft.similarGapsUsed.length > 0 && (
                          <span className="text-[11px] text-gray-600">
                            Referenced {draft.similarGapsUsed.length} existing article{draft.similarGapsUsed.length > 1 ? "s" : ""}
                          </span>
                        )}
                      </div>

                      <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl px-4 py-3">
                        <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wide mb-1">Gap Summary</p>
                        <p className="text-sm text-gray-200">{draft.gapSummary}</p>
                      </div>

                      {editing ? (
                        <div>
                          <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wide mb-2">Edit Draft</p>
                          <textarea
                            value={editText}
                            onChange={(e) => setEditText(e.target.value)}
                            className="w-full h-72 bg-white/[0.03] border border-indigo-500/30 rounded-xl px-4 py-3 text-sm text-gray-200 leading-relaxed resize-y focus:outline-none focus:border-indigo-400/50 transition-colors"
                          />
                        </div>
                      ) : (
                        <div>
                          <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wide mb-2">Drafted Article</p>
                          <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl px-4 py-3 text-sm text-gray-300 leading-relaxed whitespace-pre-wrap">
                            {draft.draft}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {!draft && !alreadyResolved && selected.outcome === "ESCALATED" && (
                    <div className="flex flex-col items-center justify-center h-full text-center">
                      <p className="text-sm text-gray-500">No draft available for this conversation.</p>
                    </div>
                  )}
                </div>

                {/* Action bar */}
                {draft && !alreadyResolved && (
                  <div className="shrink-0 px-6 py-4 border-t border-white/[0.06] bg-[#0f0f17]/50">
                    {editing ? (
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleApprove(draft.id, editText)}
                          className="flex-1 bg-emerald-500 hover:bg-emerald-400 text-white text-sm font-medium rounded-xl px-4 py-2.5 transition-colors"
                        >
                          Save & Approve
                        </button>
                        <button
                          onClick={() => { setEditing(false); setEditText(""); }}
                          className="px-4 py-2.5 text-sm text-gray-400 hover:text-white transition-colors"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleApprove(draft.id)}
                          className="flex-1 bg-emerald-500 hover:bg-emerald-400 text-white text-sm font-medium rounded-xl px-4 py-2.5 transition-colors"
                        >
                          Approve Article
                        </button>
                        <button
                          onClick={() => { setEditText(draft.draft); setEditing(true); }}
                          className="px-4 py-2.5 bg-white/[0.04] hover:bg-white/[0.08] text-gray-300 text-sm font-medium rounded-xl transition-colors"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleReject(draft.id)}
                          className="px-4 py-2.5 text-sm text-gray-500 hover:text-red-400 transition-colors"
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ── Knowledge Base View ── */}
          {view === "knowledge" && (
            <div className="h-full overflow-y-auto px-6 py-6">
              <div className="mb-6">
                <h2 className="text-lg font-semibold text-white">Knowledge Base</h2>
                <p className="text-sm text-gray-500 mt-1">
                  {resolvedGaps.length} articles — auto-drafted by Claude, approved by humans
                </p>
              </div>

              {resolvedGaps.length === 0 && (
                <div className="text-center py-16">
                  <p className="text-gray-600">No articles yet. Approve drafts from the review queue.</p>
                </div>
              )}

              <div className="space-y-2">
                {[...resolvedGaps]
                  .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
                  .map((g) => (
                    <div key={g.id} className="bg-white/[0.02] border border-white/[0.06] rounded-xl overflow-hidden">
                      <button
                        onClick={() => setExpandedGapId(expandedGapId === g.id ? null : g.id)}
                        className="w-full text-left px-5 py-4 hover:bg-white/[0.02] transition-colors"
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2.5 mb-1.5">
                              <span className="h-2 w-2 rounded-full bg-emerald-400/60" />
                              <span className="text-xs text-gray-500">{g.category}</span>
                              <span className="text-[11px] px-1.5 py-0.5 rounded bg-white/[0.04] text-gray-500">
                                {g.approvedBy === "human" ? "Human approved" : "Seeded"}
                              </span>
                            </div>
                            <p className="text-sm text-gray-200">{g.gapSummary}</p>
                          </div>
                          <svg
                            width="16" height="16" viewBox="0 0 16 16" fill="none"
                            className={`shrink-0 text-gray-600 transition-transform ${expandedGapId === g.id ? "rotate-180" : ""}`}
                          >
                            <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                          </svg>
                        </div>
                      </button>
                      {expandedGapId === g.id && (
                        <div className="px-5 pb-4 border-t border-white/[0.04]">
                          <div className="pt-4 text-sm text-gray-400 leading-relaxed whitespace-pre-wrap">
                            {g.knowledgeArticle}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
