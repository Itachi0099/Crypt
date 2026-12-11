"use client";

import { ArrowUpRight, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export function BandcampPlayer({ url }: { url: string }) {
  const request = useRef<AbortController | null>(null);
  const [player, setPlayer] = useState<{ url: string; kind: "track" | "album" }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => () => request.current?.abort(), []);

  async function open() {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError("");
    try {
      const params = new URLSearchParams({ url });
      const res = await fetch(`/api/discover/bandcamp?${params}`, { signal: controller.signal });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message ?? "The Bandcamp player is unavailable.");
      if (!controller.signal.aborted) setPlayer(data);
    } catch (error) {
      if (!controller.signal.aborted)
        setError(error instanceof Error ? error.message : "The Bandcamp player is unavailable.");
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return (
    <div className="bandcamp-listen">
      <div className="highlight-actions">
        <button
          type="button"
          className="highlight-play"
          aria-expanded={Boolean(player)}
          disabled={busy}
          onClick={player ? () => setPlayer(undefined) : open}
        >
          {!player && <Play size={14} aria-hidden="true" />}
          {busy ? "Loading Bandcamp…" : player ? "Close player" : "Play here with Bandcamp"}
        </button>
        <a className="inline-action highlight-source" href={url} target="_blank" rel="noopener">
          Open on Bandcamp <ArrowUpRight size={14} aria-hidden="true" />
        </a>
      </div>
      {error && (
        <p role="status" className="muted text-sm">
          {error}
        </p>
      )}
      {player && (
        <iframe
          className="bandcamp-player"
          src={player.url}
          width="100%"
          height={player.kind === "album" ? 355 : 120}
          title={`Bandcamp ${player.kind} player`}
          referrerPolicy="strict-origin-when-cross-origin"
        />
      )}
    </div>
  );
}
