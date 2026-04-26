import React, { useCallback, useState } from "react";
import mammoth from "mammoth";

export default function FileUploader({ onTextLoaded }) {
  const [dragOver, setDragOver] = useState(false);

  const handleFiles = useCallback(
    async (files) => {
      const file = files?.[0];
      if (!file) return;

      const name = file.name?.toLowerCase() || "";
      if (name.endsWith(".txt")) {
        const text = await file.text();
        onTextLoaded?.(text || "");
        return;
      }

      if (name.endsWith(".docx")) {
        const buf = await file.arrayBuffer();
        const res = await mammoth.extractRawText({ arrayBuffer: buf });
        onTextLoaded?.(res.value || "");
        return;
      }
    },
    [onTextLoaded],
  );

  return (
    <div
      className={`rounded-2xl border-2 border-dashed p-4 transition ${
        dragOver
          ? "border-indigo-400 bg-indigo-500/10"
          : "border-slate-200/70 dark:border-slate-800/70 bg-white/40 dark:bg-slate-950/20"
      }`}
      onDragEnter={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        setDragOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        handleFiles(e.dataTransfer.files);
      }}
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="font-semibold text-sm">Upload file</div>
          <div className="text-xs text-slate-600 dark:text-slate-300 mt-1">
            Drag & drop a <span className="font-semibold">.txt</span> or <span className="font-semibold">.docx</span>
          </div>
        </div>
      </div>
      <div className="mt-3">
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 text-white px-3 py-2 text-sm font-semibold hover:bg-indigo-500">
          Choose file
          <input
            className="hidden"
            type="file"
            accept=".txt,.docx"
            onChange={(e) => handleFiles(e.target.files)}
          />
        </label>
      </div>
    </div>
  );
}

