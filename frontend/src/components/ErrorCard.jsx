import React from "react";
import { ThumbsDown, ThumbsUp } from "lucide-react";

function badgeClass(type) {
  if (type === "style") return "bg-amber-500/15 text-amber-200 border-amber-400/30";
  if (type === "spelling") return "bg-red-500/15 text-red-200 border-red-400/30";
  return "bg-red-500/15 text-red-200 border-red-400/30";
}

export default function ErrorCard({
  error,
  x = 0,
  y = 0,
  onClose,
  onFixSuggestion,
  onIgnore,
  onFeedback,
}) {
  if (!error) return null;

  const suggestions = error.suggestions || [];

  return (
    <div
      className="fixed z-50 w-[min(420px,92vw)]"
      style={{ top: y, left: x, transform: "translate(-10px, 10px)" }}
      role="dialog"
      aria-modal="true"
    >
      <div className="rounded-2xl shadow-soft border border-slate-200/70 dark:border-slate-800/60 bg-white/90 dark:bg-slate-950/80 backdrop-blur px-4 py-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${badgeClass(error.type)}`}>
              {error.type.toUpperCase()}
            </div>
            <div className="mt-3 text-sm font-semibold">What to fix</div>
            <div className="mt-1 text-sm text-slate-700 dark:text-slate-200">
              {error.message}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-xs text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-900"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        {error.original ? (
          <div className="mt-3 rounded-xl bg-slate-100/60 dark:bg-slate-900/30 border border-slate-200/60 dark:border-slate-800/60 p-3">
            <div className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">Original</div>
            <div className="text-sm font-semibold mt-1">{error.original}</div>
          </div>
        ) : null}

        <div className="mt-4">
          <div className="text-sm font-semibold">Suggested fixes</div>
          {suggestions.length ? (
            <div className="mt-2 space-y-2">
              {suggestions.slice(0, 2).map((sug, idx) => (
                <div key={sug} className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onFixSuggestion?.(idx)}
                    className="flex-1 rounded-xl bg-indigo-600 text-white px-3 py-2 text-sm font-semibold hover:bg-indigo-500"
                  >
                    {sug}
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onFeedback?.({ suggestion: sug, vote: "up" })}
                      className="rounded-lg p-2 border border-slate-200/60 dark:border-slate-800/60 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900"
                      aria-label="Helpful"
                      title="Helpful"
                    >
                      <ThumbsUp size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onFeedback?.({ suggestion: sug, vote: "down" })}
                      className="rounded-lg p-2 border border-slate-200/60 dark:border-slate-800/60 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900"
                      aria-label="Not helpful"
                      title="Not helpful"
                    >
                      <ThumbsDown size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              No automatic suggestions available for this item.
            </div>
          )}
        </div>

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={onIgnore}
            className="flex-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700/60 px-3 py-2 text-sm font-semibold hover:bg-slate-200/60 dark:hover:bg-slate-700/40"
          >
            Ignore
          </button>
        </div>
      </div>
    </div>
  );
}

