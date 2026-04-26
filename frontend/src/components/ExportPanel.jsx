import axios from "axios";
import React, { useState } from "react";
import { Copy, Download, FileText } from "lucide-react";

export default function ExportPanel({ correctedText }) {
  const [busy, setBusy] = useState(false);

  const copyToClipboard = async () => {
    if (!correctedText) return;
    try {
      await navigator.clipboard.writeText(correctedText);
    } catch {
      // Fallback for older browsers
      const ta = document.createElement("textarea");
      ta.value = correctedText;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
  };

  const downloadTxt = () => {
    if (!correctedText) return;
    const blob = new Blob([correctedText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "grammarai-corrected.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadDocx = async () => {
    if (!correctedText || busy) return;
    setBusy(true);
    try {
      const res = await axios.post(
        "/api/export-docx",
        { text: correctedText },
        { responseType: "blob", timeout: 20000 },
      );
      const blob = new Blob([res.data], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "grammarai-corrected.docx";
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200/70 dark:border-slate-800/60 bg-white/60 dark:bg-slate-900/25 p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <FileText size={16} className="text-indigo-500" />
          <div className="font-semibold text-sm">Export</div>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
        <button
          type="button"
          onClick={copyToClipboard}
          disabled={!correctedText}
          className="rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700/60 px-3 py-2 text-sm font-semibold hover:bg-slate-200/60 dark:hover:bg-slate-700/40 disabled:opacity-60 disabled:cursor-not-allowed"
        >
          <span className="inline-flex items-center gap-2 justify-center">
            <Copy size={16} /> Copy
          </span>
        </button>
        <button
          type="button"
          onClick={downloadTxt}
          disabled={!correctedText}
          className="rounded-xl bg-indigo-600 text-white px-3 py-2 text-sm font-semibold hover:bg-indigo-500 disabled:opacity-60 disabled:cursor-not-allowed"
        >
          <span className="inline-flex items-center gap-2 justify-center">
            <Download size={16} /> .txt
          </span>
        </button>
        <button
          type="button"
          onClick={downloadDocx}
          disabled={!correctedText || busy}
          className="rounded-xl bg-indigo-600/90 text-white px-3 py-2 text-sm font-semibold hover:bg-indigo-500 disabled:opacity-60 disabled:cursor-not-allowed"
        >
          <span className="inline-flex items-center gap-2 justify-center">
            <Download size={16} /> .docx
          </span>
        </button>
      </div>
      <div className="mt-2 text-xs text-slate-600 dark:text-slate-300">
        Export is based on the latest corrected text.
      </div>
    </div>
  );
}

