import React from "react";

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

export default function ScoreGauge({ score = 0 }) {
  const s = clamp(Number(score) || 0, 0, 100);
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const dash = (s / 100) * circumference;

  let color = "text-red-500";
  if (s >= 80) color = "text-emerald-500";
  else if (s >= 60) color = "text-amber-500";

  return (
    <div className="flex items-center gap-4">
      <div className="relative">
        <svg width="120" height="120" viewBox="0 0 120 120" className="opacity-95">
          <circle cx="60" cy="60" r={radius} className="stroke-slate-200 dark:stroke-slate-800" strokeWidth="10" fill="none" />
          <circle
            cx="60"
            cy="60"
            r={radius}
            className={`${color}`}
            strokeWidth="10"
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${dash} ${circumference - dash}`}
            transform="rotate(-90 60 60)"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <div className={`text-2xl font-bold ${color}`}>{s}</div>
          <div className="text-[11px] leading-none text-slate-500 dark:text-slate-400">Grammar score</div>
        </div>
      </div>
    </div>
  );
}

