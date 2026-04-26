import React, { useEffect, useMemo, useRef } from "react";

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function normalizeText(s) {
  return String(s || "").replaceAll("\u00A0", " ");
}

function getCaretOffsetWithin(el) {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) return 0;
  const range = selection.getRangeAt(0);
  if (!el.contains(range.endContainer)) return 0;
  const preRange = range.cloneRange();
  preRange.selectNodeContents(el);
  preRange.setEnd(range.endContainer, range.endOffset);
  return preRange.toString().length;
}

function setCaretOffset(el, offset) {
  const selection = window.getSelection();
  if (!selection) return;
  const range = document.createRange();
  let currentOffset = 0;

  const walker = document.createNodeIterator(el, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  while (node) {
    const len = node.textContent?.length ?? 0;
    if (currentOffset + len >= offset) {
      const innerOffset = Math.max(0, offset - currentOffset);
      range.setStart(node, innerOffset);
      range.collapse(true);
      selection.removeAllRanges();
      selection.addRange(range);
      return;
    }
    currentOffset += len;
    node = walker.nextNode();
  }

  // If offset is at the end, place at end of last text node (or at root).
  if (!el.firstChild) {
    range.setStart(el, 0);
  } else {
    range.setStart(el, el.childNodes.length);
  }
  range.collapse(true);
  selection.removeAllRanges();
  selection.addRange(range);
}

function buildHighlightedHtml(text, errors, ignoredIds) {
  const ignored = ignoredIds instanceof Set ? ignoredIds : new Set(ignoredIds || []);
  const safeText = normalizeText(text);
  const len = safeText.length;

  const candidates = (errors || [])
    .filter((e) => e && typeof e.start_index === "number" && typeof e.end_index === "number")
    .filter((e) => !ignored.has(e.id))
    .map((e) => ({
      ...e,
      start: Math.max(0, Math.min(len, e.start_index)),
      end: Math.max(0, Math.min(len, e.end_index)),
    }))
    .filter((e) => e.end > e.start);

  candidates.sort((a, b) => {
    if (a.start !== b.start) return a.start - b.start;
    return b.end - a.end;
  });

  let html = "";
  let cursor = 0;

  for (const e of candidates) {
    if (e.start < cursor) continue; // avoid overlap/nesting

    html += escapeHtml(safeText.slice(cursor, e.start));

    const underlineColor = e.type === "style" ? "#f59e0b" : "#ef4444";
    const title = escapeHtml(e.message || "");
    const spanText = escapeHtml(safeText.slice(e.start, e.end));

    html += `<span data-error-id="${e.id}" title="${title}" style="text-decoration: underline; text-decoration-color: ${underlineColor}; text-decoration-thickness: 2px; text-underline-offset: 2px; cursor: pointer;">${spanText}</span>`;

    cursor = e.end;
  }

  html += escapeHtml(safeText.slice(cursor));
  return html;
}

export default function RichTextEditor({
  text,
  onTextChange,
  errors,
  ignoredErrorIds,
  onErrorActivate,
  disabled,
}) {
  const editorRef = useRef(null);
  const lastHtmlRef = useRef("");

  const renderedHtml = useMemo(() => {
    return buildHighlightedHtml(text || "", errors || [], ignoredErrorIds || new Set());
  }, [text, errors, ignoredErrorIds]);

  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;

    if (disabled) return;

    if (lastHtmlRef.current !== renderedHtml) {
      const shouldRestoreCaret = document.activeElement === el;
      const caretOffset = shouldRestoreCaret ? getCaretOffsetWithin(el) : null;

      el.innerHTML = renderedHtml || "";
      lastHtmlRef.current = renderedHtml;

      if (shouldRestoreCaret && caretOffset !== null) {
        requestAnimationFrame(() => setCaretOffset(el, caretOffset));
      }
    }
  }, [renderedHtml, disabled]);

  return (
    <div className="rounded-2xl border border-slate-200/70 dark:border-slate-800/60 bg-white/60 dark:bg-slate-900/25 overflow-hidden">
      <div className="p-3 border-b border-slate-200/60 dark:border-slate-800/60 flex items-center justify-between gap-2">
        <div className="text-sm font-semibold">Editor</div>
        <div className="text-xs text-slate-500 dark:text-slate-400">Click an underline for details</div>
      </div>
      <div className="p-3">
        <div className="relative">
          <div
            ref={editorRef}
            contentEditable={!disabled}
            suppressContentEditableWarning
            className={`min-h-[320px] outline-none rounded-xl border border-slate-200/60 dark:border-slate-800/60 px-4 py-3 leading-6 whitespace-pre-wrap break-words bg-white/40 dark:bg-slate-950/20 text-slate-900 dark:text-slate-50`}
            onInput={(e) => {
              const v = normalizeText(e.currentTarget.textContent);
              onTextChange?.(v);
            }}
            onFocus={() => {
              if (editorRef.current && !editorRef.current.innerHTML && (text || "").length) {
                editorRef.current.innerHTML = renderedHtml;
                lastHtmlRef.current = renderedHtml;
              }
            }}
            onClick={(e) => {
              const target = e.target;
              if (!(target instanceof Element)) return;
              const span = target.closest("[data-error-id]");
              if (!span) return;
              const errorId = span.getAttribute("data-error-id");
              const rect = span.getBoundingClientRect();
              const error = (errors || []).find((er) => er.id === errorId);
              if (error) {
                onErrorActivate?.({
                  error,
                  x: Math.min(window.innerWidth - 420, Math.max(16, rect.left)),
                  y: Math.min(window.innerHeight - 280, Math.max(16, rect.bottom)),
                });
              }
            }}
          />

          {!disabled && (!text || !text.trim()) ? (
            <div className="pointer-events-none absolute left-4 top-3 text-slate-400 dark:text-slate-500 text-sm">
              Paste or type your text to check grammar and style…
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

