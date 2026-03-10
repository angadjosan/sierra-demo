"use client";

import { Conversation } from "@/lib/types";

interface ConversationPanelProps {
  conversations: Conversation[];
  selectedId: string | null;
  onSelect: (c: Conversation) => void;
}

export default function ConversationPanel({
  conversations,
  selectedId,
  onSelect,
}: ConversationPanelProps) {
  const sorted = [...conversations].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  const selected = conversations.find((c) => c.id === selectedId);

  return (
    <div className="flex flex-col h-full">
      <div className="px-4 py-3 border-b border-gray-800">
        <h2 className="text-sm font-semibold text-gray-300 uppercase tracking-wider">
          Conversations
        </h2>
      </div>

      {!selected ? (
        <div className="flex-1 overflow-y-auto">
          {sorted.map((c) => (
            <button
              key={c.id}
              onClick={() => onSelect(c)}
              className={`w-full text-left px-4 py-3 border-b border-gray-800/50 hover:bg-gray-800/50 transition-colors ${
                selectedId === c.id ? "bg-gray-800" : ""
              }`}
            >
              <div className="flex items-center gap-2 mb-1">
                <span
                  className={`text-xs font-medium px-1.5 py-0.5 rounded ${
                    c.outcome === "ESCALATED"
                      ? "bg-red-900/50 text-red-400"
                      : "bg-emerald-900/50 text-emerald-400"
                  }`}
                >
                  {c.outcome}
                </span>
                <span className="text-xs text-gray-500">{c.brand}</span>
                <span className="text-xs text-gray-600 ml-auto">{c.category}</span>
              </div>
              <p className="text-sm text-gray-300 truncate">
                {c.turns[0]?.content.slice(0, 80)}...
              </p>
              {c.detectedGap && (
                <p className="text-xs text-amber-400/80 mt-1 truncate">
                  Gap: {c.detectedGap}
                </p>
              )}
            </button>
          ))}
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto">
          <button
            onClick={() => onSelect(null as unknown as Conversation)}
            className="w-full text-left px-4 py-2 text-xs text-blue-400 hover:text-blue-300 border-b border-gray-800/50"
          >
            ← Back to list
          </button>

          <div className="px-4 py-3 border-b border-gray-800/50">
            <div className="flex items-center gap-2 mb-2">
              <span
                className={`text-xs font-medium px-1.5 py-0.5 rounded ${
                  selected.outcome === "ESCALATED"
                    ? "bg-red-900/50 text-red-400"
                    : "bg-emerald-900/50 text-emerald-400"
                }`}
              >
                {selected.outcome}
              </span>
              <span className="text-sm font-medium text-gray-200">{selected.brand}</span>
              <span className="text-xs text-gray-500">{selected.category}</span>
            </div>
            {selected.detectedGap && (
              <div className="bg-amber-900/20 border border-amber-800/30 rounded px-3 py-2 mb-3">
                <p className="text-xs font-medium text-amber-400">Detected Gap</p>
                <p className="text-sm text-amber-200/80 mt-0.5">{selected.detectedGap}</p>
              </div>
            )}
          </div>

          <div className="px-4 py-3 space-y-3">
            {selected.turns.map((turn, i) => (
              <div
                key={i}
                className={`rounded-lg px-3 py-2 text-sm ${
                  turn.role === "customer"
                    ? "bg-gray-800 text-gray-200"
                    : "bg-blue-900/30 text-blue-200 ml-4"
                }`}
              >
                <p className="text-xs font-medium mb-1 text-gray-500 uppercase">
                  {turn.role}
                </p>
                <p className="whitespace-pre-wrap">{turn.content}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
