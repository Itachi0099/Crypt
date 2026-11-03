import React from "react";

export interface DemoBadgeProps {
  origin?: "demo" | "real";
  className?: string;
}

export function DemoBadge({ origin = "demo", className = "" }: DemoBadgeProps) {
  if (origin === "real") {
    return (
      <span
        aria-label="Verified Real Data"
        className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold uppercase tracking-wider bg-emerald-950/80 text-emerald-400 border border-emerald-800/80 ${className}`}
      >
        REAL
      </span>
    );
  }

  return (
    <span
      aria-label="Simulated Demo Data"
      className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold uppercase tracking-wider bg-amber-950/80 text-amber-400 border border-amber-800/80 ${className}`}
    >
      DEMO
    </span>
  );
}
