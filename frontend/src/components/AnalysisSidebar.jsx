import React from "react";
import { Sparkles } from "lucide-react";
import ScoreGauge from "./ScoreGauge.jsx";

function formatNumber(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return 0;
  return v;
}

function qualityBadge(quality) {
  const q = (quality || "").toLowerCase();
  if (q === "excellent") return "bg-emerald-500/15 text-emerald-300 border-emerald-400/30";
  if (q === "good") return "bg-emerald-500/10 text-emerald-200 border-emerald-400/30";
  if (q === "fair") return "bg-amber-500/10 text-amber-200 border-amber-400/30";
  return "bg-red-500/10 text-red-200 border-red-400/30";
}

export default function AnalysisSidebar({
  loading,
  analysis,
  groupedErrors,
  errorCount,
  onFixAll,
  onIgnoreAll,
  ignoredCount,
  onActivateError,
  diffView,
}) {
  const stats = analysis?.stats || null;
  const errors = analysis?.grammar_errors || [];

  return (
    <aside className="w-full lg:w-[30%] bg-white/60 dark:bg-slate-900/30 border border-slate-200/60 dark:border-slate-800/60 rounded-2xl shadow-soft overflow-hidden">
      <div className="p-4 border-b border-slate-200/60 dark:border-slate-800/60">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles size={16} className="text-indigo-500" />
              <div className="font-semibold">Analysis</div>
            </div>
            <div className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              Live stats as you type
            </div>
          </div>
          <div className="text-xs px-2 py-1 rounded-lg bg-slate-100/60 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-700/60">
            {loading ? "Analyzing…" : `${errorCount} issues`}
          </div>
        </div>
      </div>

      <div className="p-4 space-y-4">
        {/* Stats */}
        <div className="grid grid-cols-1 gap-3">
          <ScoreGauge score={stats?.grammar_score || 0} />
          <div className="flex items-center justify-between gap-3">
            <div className="text-sm font-medium">Quality</div>
            <div
              className={`text-xs font-semibold border rounded-full px-3 py-1 ${qualityBadge(stats?.quality_rating)}`}
            >
              {stats?.quality_rating || "—"}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {loading ? (
              <>
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="h-10 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
                ))}
              </>
            ) : (
              <>
                <Stat label="Words" value={formatNumber(stats?.word_count)} />
                <Stat label="Sentences" value={formatNumber(stats?.sentence_count)} />
                <Stat label="Characters" value={formatNumber(stats?.character_count)} />
                <Stat label="Read time" value={`${stats?.reading_time_minutes || 0} min`} />
                <Stat label="Readability" value={`${stats?.readability_score || 0}`} />
                <Stat label="Ignored" value={ignoredCount} />
              </>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onFixAll}
            disabled={loading || !errors?.length}
            className="flex-1 rounded-xl bg-indigo-600 text-white px-3 py-2 text-sm font-semibold disabled:opacity-60 disabled:cursor-not-allowed hover:bg-indigo-500"
          >
            Fix All
          </button>
          <button
            type="button"
            onClick={onIgnoreAll}
            disabled={loading || !errors?.length}
            className="flex-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700/60 px-3 py-2 text-sm font-semibold disabled:opacity-60 disabled:cursor-not-allowed hover:bg-slate-200/60 dark:hover:bg-slate-700/40"
          >
            Ignore All
          </button>
        </div>

        {/* Error groups */}
        <div className="space-y-2">
          <div className="font-semibold text-sm">Issues by type</div>
          {loading ? (
            <div className="space-y-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-12 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
              ))}
            </div>
          ) : (
            <>
              <Group
                title="Grammar"
                items={(groupedErrors?.grammar || []).slice(0, 20)}
                onActivate={onActivateError}
              />
              <Group
                title="Style"
                items={(groupedErrors?.style || []).slice(0, 20)}
                onActivate={onActivateError}
              />
              <Group
                title="Spelling"
                items={(groupedErrors?.spelling || []).slice(0, 20)}
                onActivate={onActivateError}
              />
            </>
          )}
          {!loading && errorCount === 0 ? (
            <div className="text-sm text-slate-600 dark:text-slate-300 bg-slate-100/40 dark:bg-slate-800/30 border border-slate-200/60 dark:border-slate-700/60 rounded-xl p-3">
              No issues found. Great job!
            </div>
          ) : null}
        </div>

        {/* Diff view */}
        {diffView?.before && diffView?.after ? (
          <div className="rounded-2xl border border-slate-200/60 dark:border-slate-800/60 bg-slate-50/50 dark:bg-slate-900/20 overflow-hidden">
            <div className="p-3 border-b border-slate-200/60 dark:border-slate-800/60 text-sm font-semibold">
              Before / After
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-0">
              <Pane title="Before" value={diffView.before} />
              <Pane title="After" value={diffView.after} />
            </div>
          </div>
        ) : null}
      </div>
    </aside>
  );
}

function Stat({ label, value }) {
  return (
    <div className="h-10 rounded-xl bg-slate-100/60 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-700/60 px-3 flex flex-col justify-center">
      <div className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</div>
      <div className="text-sm font-semibold">{value}</div>
    </div>
  );
}

function Group({ title, items, onActivate }) {
  return (
    <div className="rounded-xl border border-slate-200/60 dark:border-slate-800/60 bg-white/50 dark:bg-slate-900/20">
      <div className="p-3 flex items-center justify-between">
        <div className="text-sm font-semibold">{title}</div>
        <div className="text-xs text-slate-500 dark:text-slate-400">{items.length} shown</div>
      </div>
      <div className="px-3 pb-3 space-y-2">
        {items.length ? (
          items.map((e) => (
            <button
              key={e.id}
              type="button"
              onClick={() => onActivate?.(e)}
              className="w-full text-left rounded-lg hover:bg-slate-100/70 dark:hover:bg-slate-800/40 border border-transparent hover:border-slate-200/70 dark:hover:border-slate-700/70 px-2 py-2"
            >
              <div className="text-xs font-semibold">{(e.original || "").slice(0, 34) || e.message.slice(0, 34)}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">{e.message}</div>
            </button>
          ))
        ) : (
          <div className="text-xs text-slate-500 dark:text-slate-400 px-2">No issues.</div>
        )}
      </div>
    </div>
  );
}

function Pane({ title, value }) {
  return (
    <div className="p-3">
      <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">{title}</div>
      <pre className="text-xs whitespace-pre-wrap break-words max-h-44 overflow-auto bg-white/40 dark:bg-slate-950/20 border border-slate-200/60 dark:border-slate-800/60 rounded-xl p-2">
        {value}
      </pre>
    </div>
  );
}

