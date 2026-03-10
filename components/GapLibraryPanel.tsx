"use client";

import { useState } from "react";
import { ResolvedGap, DraftArticle } from "@/lib/types";

interface GapLibraryPanelProps {
  resolvedGaps: ResolvedGap[];
  draftArticles: DraftArticle[];
}

export default function GapLibraryPanel({
  resolvedGaps,
  draftArticles,
}: GapLibraryPanelProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const pendingDrafts = draftArticles.filter((d) => d.status === "PENDING");

  const sorted = [...resolvedGaps].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  return (
    <div className="flex flex-col h-full">
      <div className="px-4 py-3 border-b border-gray-800">
        <h2 className="text-sm font-semibold text-gray-300 uppercase tracking-wider">
          Knowledge Gaps
        </h2>
      </div>

      <div className="flex-1 overflow-y-auto">
        {pendingDrafts.length > 0 && (
          <div className="px-4 py-2 border-b border-gray-800/50">
            <p className="text-xs font-semibold text-amber-400 uppercase mb-2">
              Pending Review
            </p>
            {pendingDrafts.map((d) => (
              <div
                key={d.id}
                className="bg-amber-900/15 border border-amber-800/30 rounded px-3 py-2 mb-2"
              >
                <div className="flex items-center gap-2 mb-1">
                  <span className="h-2 w-2 rounded-full bg-amber-400" />
                  <span className="text-xs text-amber-400 font-medium">PENDING DRAFT</span>
                  <span className="text-xs text-gray-500 ml-auto">
                    {d.confidence}
                  </span>
                </div>
                <p className="text-sm text-gray-300">{d.gapSummary}</p>
              </div>
            ))}
          </div>
        )}

        <div className="px-4 py-2">
          <p className="text-xs font-semibold text-emerald-400 uppercase mb-2">
            Resolved ({sorted.length})
          </p>
          {sorted.map((g) => (
            <div key={g.id} className="mb-2">
              <button
                onClick={() => setExpandedId(expandedId === g.id ? null : g.id)}
                className="w-full text-left bg-gray-800/40 hover:bg-gray-800/70 rounded px-3 py-2 transition-colors"
              >
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-emerald-400 text-xs">✓</span>
                  <span className="text-xs text-gray-500">{g.category}</span>
                  <span className="text-xs text-gray-600 ml-auto">
                    {g.approvedBy === "human" ? "Human approved" : "Seeded"}
                  </span>
                </div>
                <p className="text-sm text-gray-300">{g.gapSummary}</p>
              </button>

              {expandedId === g.id && (
                <div className="bg-gray-800/30 rounded-b px-3 py-3 text-sm text-gray-400 border-t border-gray-700/50">
                  <div className="prose prose-sm prose-invert max-w-none">
                    {g.knowledgeArticle.split("\n").map((line, i) => (
                      <p key={i} className="mb-1">
                        {line}
                      </p>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
