"use client";

import { ResolvedGap, DraftArticle } from "@/lib/types";

interface StatsBarProps {
  resolvedGaps: ResolvedGap[];
  draftArticles: DraftArticle[];
}

export default function StatsBar({ resolvedGaps, draftArticles }: StatsBarProps) {
  const humanApproved = resolvedGaps.filter((g) => g.approvedBy === "human").length;
  const pending = draftArticles.filter((d) => d.status === "PENDING").length;
  const totalResolved = resolvedGaps.length;

  return (
    <div className="border-b border-gray-800 bg-gray-900/80 backdrop-blur px-6 py-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-white tracking-tight">
            Sierra Knowledge Gap Auto-Draft
          </h1>
          <p className="text-sm text-gray-400 mt-0.5">
            Powered by Claude Sonnet 4.6
          </p>
        </div>
        <div className="flex items-center gap-6 text-sm">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-gray-300">
              <span className="font-semibold text-white">{totalResolved}</span> gaps resolved
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-amber-400" />
            <span className="text-gray-300">
              <span className="font-semibold text-white">{pending}</span> pending review
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-blue-400" />
            <span className="text-gray-300">
              <span className="font-semibold text-white">{humanApproved}</span> auto-drafted today
            </span>
          </div>
          <div className="rounded-full bg-gray-800 px-3 py-1 text-xs text-gray-300">
            <span className="line-through text-gray-500">10 people writing</span>
            {" → "}
            <span className="font-semibold text-emerald-400">1 person approving</span>
          </div>
        </div>
      </div>
    </div>
  );
}
