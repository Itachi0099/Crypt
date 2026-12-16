"use client";

import { ArrowUpRight } from "lucide-react";
import { useEffect, useState } from "react";
import { apiRequest, describeError } from "@/lib/client-api";
import type { DiscoveryItem } from "@/lib/discovery-sources";
import { ListeningSearchLinks } from "./ListeningSearchLinks";

type Track = { id: string; title: string; url: string };
type TrackResult = { tracks: Track[] } | { error: string };

export function AudiusListening({ item }: { item: DiscoveryItem }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="space-y-2">
      <button type="button" className="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open
          ? "Close Audius tracks"
          : item.kind === "track"
            ? "Listen in Crypt"
            : "Browse Audius tracks"}
      </button>
      {open && <AudiusTracks item={item} />}
    </div>
  );
}

function AudiusTracks({ item }: { item: DiscoveryItem }) {
  const [result, setResult] = useState<TrackResult>();
  const [selected, setSelected] = useState<Track>();
  const [failed, setFailed] = useState(false);
  const { id, kind, url, name, credits } = item;

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ id, kind });
    void apiRequest<{ tracks: Track[] }>(
      `/api/discover/audius?${params}`,
      "GET",
      undefined,
      controller.signal
    )
      .then((data) => {
        if (controller.signal.aborted) return;
        setResult(data);
        if (kind === "track") setSelected(data.tracks[0]);
      })
      .catch((error) => {
        if (!controller.signal.aborted) setResult({ error: describeError(error) });
      });
    return () => controller.abort();
  }, [id, kind]);

  const status = !result
    ? "Checking Audius tracks…"
    : "error" in result
      ? result.error
      : !result.tracks.length
        ? "Audius has no public streams for this result."
        : failed
          ? "Audius couldn’t play this track here. Try another track or search below."
          : undefined;

  return (
    <div className="space-y-2">
      {status && (
        <p className="muted text-sm" role="status">
          {status}
        </p>
      )}
      {result && "tracks" in result && kind !== "track" && (
        <ul className="space-y-1">
          {result.tracks.map((track) => (
            <li key={track.id}>
              <button
                type="button"
                className="button"
                aria-pressed={selected?.id === track.id}
                onClick={() => {
                  setFailed(false);
                  setSelected(track);
                }}
              >
                {track.title}
              </button>
            </li>
          ))}
        </ul>
      )}
      {selected && !failed && (
        <audio
          key={selected.id}
          className="w-full max-w-sm"
          aria-label={`Play ${selected.title}`}
          controls
          preload="none"
          src={selected.url}
          onError={() => setFailed(true)}
        />
      )}
      <div className="space-y-1">
        <ListeningSearchLinks query={[...credits, name].join(" ")} />
        <a href={url} className="inline-action text-sm" target="_blank" rel="noopener">
          Open on Audius <ArrowUpRight size={14} aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}
