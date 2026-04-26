import axios from "axios";
import React, { useEffect, useMemo, useState } from "react";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
import ThemeToggle from "./components/ThemeToggle.jsx";
import AnalysisSidebar from "./components/AnalysisSidebar.jsx";
import RichTextEditor from "./components/RichTextEditor.jsx";
import ErrorCard from "./components/ErrorCard.jsx";
import FileUploader from "./components/FileUploader.jsx";
import ExportPanel from "./components/ExportPanel.jsx";
import { useAnalyzer } from "./hooks/useAnalyzer.js";

const HISTORY_KEY = "grammarAI.history.v1";
const MAX_HISTORY = 5;

const SAMPLE_TEXTS = [
  {
    title: "Sample: Everyday email",
    text: `Hi Sarah,

I hope you are doing well. I’m writing because I was thinking about the meeting due to the fact that the schedule has changed at this point in time.

Please let me know if you can confirm the time.`,
  },
  {
    title: "Sample: Blog paragraph",
    text: `Due to the fact that the market was expanding rapidly, the company has the ability to grow faster than expected. In order to improve results, we are using multiple strategies that were designed by experts.

However, at this point in time, the progress is still slow.`,
  },
  {
    title: "Sample: Simple request",
    text: `The report was submitted by John. It has the ability to be reviewed by the team. Please send the feedback at this point in time.

Thank you!`,
  },
];

function safeParseHistory(raw) {
  try {
    const v = JSON.parse(raw);
    if (!Array.isArray(v)) return [];
    return v;
  } catch {
    return [];
  }
}

export default function App() {
  const [text, setText] = useState("");
  const { loading, apiError, analysis, groupedErrors, errorCount } = useAnalyzer(text);

  const allErrors = analysis?.grammar_errors || [];

  const [ignoredErrorIds, setIgnoredErrorIds] = useState(() => new Set());
  const [activeErrorCard, setActiveErrorCard] = useState(null); // {error,x,y}
  const [diffView, setDiffView] = useState({ before: "", after: "" });

  const [urlInput, setUrlInput] = useState("");
  const [fixBusy, setFixBusy] = useState(false);

  const ignoredCount = ignoredErrorIds.size;

  const ignoredIdsSetMemo = useMemo(() => ignoredErrorIds, [ignoredErrorIds]);

  const activeErrorsUnignored = useMemo(() => {
    const ignored = ignoredIdsSetMemo;
    return allErrors.filter((e) => !ignored.has(e.id));
  }, [allErrors, ignoredIdsSetMemo]);

  // History: save last 5 analyzed docs
  useEffect(() => {
    if (loading) return;
    const value = (text || "").trim();
    if (!value) return;
    const entry = {
      ts: Date.now(),
      text,
      stats: analysis?.stats || null,
      errorCount: allErrors.length,
    };

    const history = safeParseHistory(window.localStorage.getItem(HISTORY_KEY));
    const next = [entry, ...history.filter((h) => h?.text !== text)].slice(0, MAX_HISTORY);
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  }, [loading, analysis, text]);

  const submitFeedback = async ({ errorId, vote, suggestion }) => {
    try {
      await axios.post("/api/feedback", {
        error_id: errorId,
        vote,
        suggestion,
      });
    } catch {
      // Non-critical UX
    }
  };

  const applyFix = async (errorIds, suggestionIndexByErrorId = {}) => {
    if (!errorIds?.length) return;
    setFixBusy(true);
    const before = text;
    try {
      const res = await axios.post("/api/fix-all", {
        text,
        error_ids: errorIds,
        suggestion_index_by_error_id: suggestionIndexByErrorId,
      });
      setText(res.data.corrected_text || "");
      setDiffView({ before, after: res.data.corrected_text || "" });
      setIgnoredErrorIds(new Set());
      setActiveErrorCard(null);
    } finally {
      setFixBusy(false);
    }
  };

  const handleFixAll = () => {
    const ids = activeErrorsUnignored.map((e) => e.id);
    const mapping = Object.fromEntries(ids.map((id) => [id, 0]));
    return applyFix(ids, mapping);
  };

  const handleIgnoreAll = () => {
    const ids = allErrors.map((e) => e.id);
    setIgnoredErrorIds(new Set(ids));
    setActiveErrorCard(null);
  };

  const handleActivateError = (error) => {
    if (!error) return;
    setActiveErrorCard({
      error,
      x: Math.max(16, Math.min(window.innerWidth - 430, window.innerWidth * 0.65)),
      y: Math.max(16, window.innerHeight * 0.15),
    });
  };

  const handleFixThis = (error, suggestionIndex) => {
    if (!error) return;
    return applyFix([error.id], { [error.id]: suggestionIndex });
  };

  const handleIgnoreThis = (errorId) => {
    setIgnoredErrorIds((prev) => {
      const next = new Set(prev);
      next.add(errorId);
      return next;
    });
    setActiveErrorCard(null);
  };

  const handleLoadSample = (idx) => {
    const sample = SAMPLE_TEXTS[idx];
    if (!sample) return;
    setText(sample.text);
    setIgnoredErrorIds(new Set());
    setDiffView({ before: "", after: "" });
    setActiveErrorCard(null);
  };

  const handleScrapeUrl = async () => {
    const url = urlInput.trim();
    if (!url) return;
    setFixBusy(true);
    try {
      const res = await axios.post("/api/scrape-url", { url });
      setText(res.data.text || "");
      setIgnoredErrorIds(new Set());
      setDiffView({ before: "", after: "" });
      setActiveErrorCard(null);
    } finally {
      setFixBusy(false);
    }
  };

  return (
    <ErrorBoundary>
      <div className="min-h-screen">
        <header className="p-4 sm:p-6 flex items-start justify-between gap-4 border-b border-slate-200/60 dark:border-slate-800/60 bg-gradient-to-b from-indigo-50/50 to-transparent dark:from-slate-950/50">
          <div className="max-w-3xl">
            <div className="text-2xl font-bold text-slate-900 dark:text-slate-50">GrammarAI</div>
            <div className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              Intelligent Writing Assistant — grammar, style and rewrite suggestions
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <ThemeToggle />
              <button
                type="button"
                onClick={() => handleLoadSample(0)}
                className="rounded-xl bg-white/60 dark:bg-slate-900/40 border border-slate-200/60 dark:border-slate-800/60 px-3 py-2 text-sm font-semibold hover:bg-white dark:hover:bg-slate-900"
              >
                Sample 1
              </button>
              <button
                type="button"
                onClick={() => handleLoadSample(1)}
                className="rounded-xl bg-white/60 dark:bg-slate-900/40 border border-slate-200/60 dark:border-slate-800/60 px-3 py-2 text-sm font-semibold hover:bg-white dark:hover:bg-slate-900"
              >
                Sample 2
              </button>
              <button
                type="button"
                onClick={() => handleLoadSample(2)}
                className="rounded-xl bg-white/60 dark:bg-slate-900/40 border border-slate-200/60 dark:border-slate-800/60 px-3 py-2 text-sm font-semibold hover:bg-white dark:hover:bg-slate-900"
              >
                Sample 3
              </button>
            </div>
          </div>

          <div className="hidden md:flex flex-col items-end gap-2 w-[340px]">
            <div className="w-full">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">URL input</div>
              <div className="flex gap-2">
                <input
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-200/70 dark:border-slate-800/60 bg-white/50 dark:bg-slate-900/30 px-3 py-2 text-sm outline-none"
                  placeholder="https://example.com"
                />
                <button
                  type="button"
                  onClick={handleScrapeUrl}
                  disabled={fixBusy || !urlInput.trim()}
                  className="rounded-xl bg-indigo-600 text-white px-3 py-2 text-sm font-semibold hover:bg-indigo-500 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  Scrape
                </button>
              </div>
            </div>
          </div>
        </header>

        <main className="p-4 sm:p-6">
          <div className="flex flex-col lg:flex-row gap-4">
            {/* Left */}
            <div className="flex-1 lg:w-[70%] space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <FileUploader
                  onTextLoaded={(t) => {
                    setText(t || "");
                    setIgnoredErrorIds(new Set());
                    setDiffView({ before: "", after: "" });
                    setActiveErrorCard(null);
                  }}
                />

                <div className="rounded-2xl border border-slate-200/70 dark:border-slate-800/60 bg-white/40 dark:bg-slate-900/20 p-4">
                  <div className="font-semibold text-sm">Quick tools</div>
                  <div className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                    Paste text directly in the editor, or use a file upload / URL scrape.
                  </div>

                  <div className="mt-4 md:hidden">
                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">URL input</div>
                    <div className="flex gap-2">
                      <input
                        value={urlInput}
                        onChange={(e) => setUrlInput(e.target.value)}
                        className="flex-1 rounded-xl border border-slate-200/70 dark:border-slate-800/60 bg-white/50 dark:bg-slate-900/30 px-3 py-2 text-sm outline-none"
                        placeholder="https://example.com"
                      />
                      <button
                        type="button"
                        onClick={handleScrapeUrl}
                        disabled={fixBusy || !urlInput.trim()}
                        className="rounded-xl bg-indigo-600 text-white px-3 py-2 text-sm font-semibold hover:bg-indigo-500 disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        Go
                      </button>
                    </div>
                  </div>

                  <div className="mt-4">
                    <ExportPanel correctedText={text} />
                  </div>
                </div>
              </div>

              <RichTextEditor
                text={text}
                onTextChange={setText}
                errors={allErrors}
                ignoredErrorIds={ignoredErrorIds}
                onErrorActivate={(payload) => {
                  if (!payload?.error) return;
                  setActiveErrorCard(payload);
                }}
                disabled={fixBusy}
              />
            </div>

            {/* Right */}
            <AnalysisSidebar
              loading={loading}
              analysis={analysis}
              groupedErrors={groupedErrors}
              errorCount={errorCount}
              ignoredCount={ignoredCount}
              diffView={diffView}
              onFixAll={handleFixAll}
              onIgnoreAll={handleIgnoreAll}
              onActivateError={handleActivateError}
            />
          </div>

          {apiError ? (
            <div className="mt-4 rounded-2xl border border-red-400/40 bg-red-500/10 text-red-200 p-4">
              <div className="font-semibold">API error</div>
              <div className="text-sm opacity-90 mt-1">{apiError}</div>
            </div>
          ) : null}
        </main>

        {activeErrorCard?.error ? (
          <ErrorCard
            error={activeErrorCard.error}
            x={activeErrorCard.x}
            y={activeErrorCard.y}
            onClose={() => setActiveErrorCard(null)}
            onIgnore={() => handleIgnoreThis(activeErrorCard.error.id)}
            onFixSuggestion={(idx) => handleFixThis(activeErrorCard.error, idx)}
            onFeedback={({ suggestion, vote }) =>
              submitFeedback({
                errorId: activeErrorCard.error.id,
                vote,
                suggestion,
              })
            }
          />
        ) : null}
      </div>
    </ErrorBoundary>
  );
}

