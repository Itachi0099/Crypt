import React from "react";
import { DemoBadge } from "../components/DemoBadge";

export default function HomePage() {
  return (
    <div className="space-y-8">
      <div className="border border-zinc-800 bg-zinc-900/40 p-6 rounded-lg space-y-3">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-mono font-bold text-zinc-100 flex items-center space-x-2">
            <span>EXCAVATION DASHBOARD</span>
          </h1>
          <DemoBadge origin="demo" />
        </div>
        <p className="text-sm text-zinc-400 font-sans max-w-2xl">
          Autonomous research terminal for investigating cryptic music identities, underground
          releases, defunct netlabel archives, and multi-alias producer networks.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="border border-zinc-800 bg-zinc-900/30 p-4 rounded-lg space-y-2">
          <div className="flex justify-between items-center text-xs font-mono text-zinc-400">
            <span>RESEARCH ENGINES</span>
            <span className="text-emerald-400">ONLINE (MOCK)</span>
          </div>
          <p className="text-2xl font-mono font-bold text-zinc-100">8 Engines</p>
          <p className="text-xs text-zinc-500">
            Identity, Alias, Sound, Label, Scene, Archive, Lost Media, Cross-Platform
          </p>
        </div>

        <div className="border border-zinc-800 bg-zinc-900/30 p-4 rounded-lg space-y-2">
          <div className="flex justify-between items-center text-xs font-mono text-zinc-400">
            <span>DISCOVERY RANKING</span>
            <span className="text-emerald-400">CONFIGURABLE</span>
          </div>
          <p className="text-2xl font-mono font-bold text-zinc-100">S = Σ(w·S)</p>
          <p className="text-xs text-zinc-500">
            Sound (Ss), Identity (Si), Obscurity (So), Archive (Sa), Scene (Sc)
          </p>
        </div>

        <div className="border border-zinc-800 bg-zinc-900/30 p-4 rounded-lg space-y-2">
          <div className="flex justify-between items-center text-xs font-mono text-zinc-400">
            <span>RUNNER MODE</span>
            <span className="text-amber-400 font-mono">IN_PROCESS</span>
          </div>
          <p className="text-2xl font-mono font-bold text-zinc-100">R0 Core</p>
          <p className="text-xs text-zinc-500">
            FSM: queued → running → paused → awaiting_approval → completed
          </p>
        </div>
      </div>
    </div>
  );
}
