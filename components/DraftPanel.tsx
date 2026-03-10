"use client";

import { useState } from "react";
import { Conversation, DraftArticle } from "@/lib/types";

interface DraftPanelProps {
  selectedConversation: Conversation | null;
  draftArticles: DraftArticle[];
  onGenerate: (conversation: Conversation) => Promise<void>;
  onApprove: (draftId: string, humanEdit?: string) => Promise<void>;
  onReject: (draftId: string) => Promise<void>;
  generating: boolean;
}

export default function DraftPanel({
  selectedConversation,
  draftArticles,
  onGenerate,
  onApprove,
  onReject,
  generating,
}: DraftPanelProps) {
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState("");

  const draft = selectedConversation
    ? draftArticles.find(
        (d) => d.conversationId === selectedConversation.id && d.status === "PENDING"
      )
    : null;

  const canGenerate =
    selectedConversation?.outcome === "ESCALATED" &&
    !draft &&
    !generating &&
    !draftArticles.some(
      (d) =>
        d.conversationId === selectedConversation.id &&
        (d.status === "APPROVED" || d.status === "EDITED_APPROVED")
    );

  const alreadyResolved = selectedConversation
    ? draftArticles.some(
        (d) =>
          d.conversationId === selectedConversation.id &&
          (d.status === "APPROVED" || d.status === "EDITED_APPROVED")
      )
    : false;

  return (
    <div className="flex flex-col h-full">
      <div className="px-4 py-3 border-b border-gray-800">
        <h2 className="text-sm font-semibold text-gray-300 uppercase tracking-wider">
          Auto-Draft
        </h2>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4">
        {!selectedConversation ? (
          <div className="flex items-center justify-center h-full">
            <p className="text-gray-600 text-sm text-center">
              Select an escalated conversation<br />to generate a knowledge article
            </p>
          </div>
        ) : selectedConversation.outcome === "RESOLVED" ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <span className="text-3xl mb-2 block">✓</span>
              <p className="text-emerald-400 text-sm">This conversation was resolved</p>
              <p className="text-gray-600 text-xs mt-1">No knowledge gap detected</p>
            </div>
          </div>
        ) : alreadyResolved ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <span className="text-3xl mb-2 block">✓</span>
              <p className="text-emerald-400 text-sm">Gap already resolved</p>
              <p className="text-gray-600 text-xs mt-1">
                A knowledge article has been approved for this gap
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* Gap info */}
            <div className="bg-red-900/15 border border-red-800/30 rounded-lg px-4 py-3 mb-4">
              <p className="text-xs font-medium text-red-400 mb-1">Gap Detected</p>
              <p className="text-sm text-gray-200">{selectedConversation.detectedGap}</p>
            </div>

            {/* Generate button */}
            {canGenerate && (
              <button
                onClick={() => onGenerate(selectedConversation)}
                className="w-full bg-blue-600 hover:bg-blue-500 text-white font-medium rounded-lg px-4 py-3 text-sm transition-colors mb-4"
              >
                Generate Draft with Claude
              </button>
            )}

            {/* Loading state */}
            {generating && (
              <div className="flex flex-col items-center justify-center py-12">
                <div className="h-8 w-8 border-2 border-blue-400 border-t-transparent rounded-full animate-spin mb-3" />
                <p className="text-sm text-gray-400">Claude is drafting...</p>
              </div>
            )}

            {/* Draft display */}
            {draft && !generating && (
              <div className="space-y-4">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xs font-medium text-blue-400 uppercase">
                    Draft — Claude Sonnet 4.6
                  </span>
                  <span
                    className={`text-xs px-1.5 py-0.5 rounded ${
                      draft.confidence === "HIGH"
                        ? "bg-emerald-900/50 text-emerald-400"
                        : draft.confidence === "MEDIUM"
                        ? "bg-amber-900/50 text-amber-400"
                        : "bg-red-900/50 text-red-400"
                    }`}
                  >
                    {draft.confidence}
                  </span>
                </div>

                <div className="bg-gray-800/50 rounded-lg px-4 py-3">
                  <p className="text-xs text-gray-500 mb-1">Gap Summary</p>
                  <p className="text-sm text-gray-200">{draft.gapSummary}</p>
                </div>

                {editing ? (
                  <textarea
                    value={editText}
                    onChange={(e) => setEditText(e.target.value)}
                    className="w-full h-64 bg-gray-800 border border-gray-700 rounded-lg px-4 py-3 text-sm text-gray-200 resize-y focus:outline-none focus:border-blue-500"
                  />
                ) : (
                  <div className="bg-gray-800/30 rounded-lg px-4 py-3 text-sm text-gray-300 whitespace-pre-wrap max-h-72 overflow-y-auto">
                    {draft.draft}
                  </div>
                )}

                {draft.similarGapsUsed.length > 0 && (
                  <p className="text-xs text-gray-500">
                    Referenced: {draft.similarGapsUsed.join(", ")}
                  </p>
                )}

                {/* Action buttons */}
                <div className="flex gap-2 pt-2">
                  {editing ? (
                    <>
                      <button
                        onClick={async () => {
                          await onApprove(draft.id, editText);
                          setEditing(false);
                        }}
                        className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-medium rounded-lg px-4 py-2.5 text-sm transition-colors"
                      >
                        Save & Approve
                      </button>
                      <button
                        onClick={() => {
                          setEditing(false);
                          setEditText("");
                        }}
                        className="px-4 py-2.5 text-sm text-gray-400 hover:text-gray-200 transition-colors"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        onClick={() => onApprove(draft.id)}
                        className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-medium rounded-lg px-4 py-2.5 text-sm transition-colors"
                      >
                        ✓ Approve
                      </button>
                      <button
                        onClick={() => {
                          setEditText(draft.draft);
                          setEditing(true);
                        }}
                        className="flex-1 bg-gray-700 hover:bg-gray-600 text-white font-medium rounded-lg px-4 py-2.5 text-sm transition-colors"
                      >
                        ✎ Edit + Approve
                      </button>
                      <button
                        onClick={() => onReject(draft.id)}
                        className="px-4 py-2.5 bg-gray-800 hover:bg-red-900/50 text-gray-400 hover:text-red-400 font-medium rounded-lg text-sm transition-colors"
                      >
                        ✗ Reject
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
