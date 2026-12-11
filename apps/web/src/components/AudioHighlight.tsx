"use client";

import type { ListeningLink } from "@crypt/source-adapters";
import { AudioLines, ArrowUpRight, Play, Search } from "lucide-react";
import { useEffect, useRef, useState, type SyntheticEvent } from "react";
import { BandcampPlayer } from "./BandcampPlayer";

export interface HighlightRecord {
  id: string;
  kind: string;
  name: string;
  sourceName: string;
  sourceUrl: string;
}

interface ListeningOptions {
  links: ListeningLink[];
  query: string;
  temporary?: boolean;
}

interface HighlightInfo {
  track: string;
  artist: string;
  start: number;
  duration: number;
  scanned: number;
  sourceUrl: string;
  licenseUrl: string;
  matched: boolean;
}

export function canRequestHighlight(record: HighlightRecord) {
  return (
    ["Track", "Release"].includes(record.kind) &&
    ["Internet Archive", "MusicBrainz", "Discogs"].includes(record.sourceName)
  );
}

function canFindListeningOptions(record: HighlightRecord) {
  return (
    canRequestHighlight(record) || (record.kind === "Artist" && record.sourceName === "MusicBrainz")
  );
}

function archivePlayerUrl(record: HighlightRecord) {
  if (record.sourceName !== "Internet Archive" || !canRequestHighlight(record)) return;
  const item = /^https:\/\/archive\.org\/details\/([\w][\w.-]{0,119})\/?$/u.exec(record.sourceUrl);
  if (item) return `https://archive.org/embed/${item[1]}`;
}

function ListeningDestinations({ options }: { options: ListeningOptions }) {
  const query = new URLSearchParams({ search_query: options.query });
  const embeds = options.links.filter(
    ({ service, url }) =>
      service === "Bandcamp" && /\/(?:track|album)\//u.test(new URL(url).pathname)
  );
  const external = options.links.filter((link) => !embeds.includes(link));
  return (
    <div className="highlight-caption">
      {!embeds.length && (
        <p role="status">
          {options.temporary
            ? "Some listening sources could not be checked."
            : "No in-app highlight is available."}
        </p>
      )}
      {embeds.map(({ url }) => (
        <BandcampPlayer key={url} url={url} />
      ))}
      <div className="highlight-actions" aria-label="Listening destinations">
        {options.links.length ? (
          external.map(({ service, url }) => (
            <a
              key={url}
              className="inline-action highlight-source"
              href={url}
              target="_blank"
              rel="noopener"
            >
              Listen on {service} <ArrowUpRight size={14} aria-hidden="true" />
            </a>
          ))
        ) : (
          <>
            <a
              className="inline-action highlight-source"
              href={`https://www.youtube.com/results?${query}`}
              target="_blank"
              rel="noopener"
            >
              Search YouTube <ArrowUpRight size={14} aria-hidden="true" />
            </a>
            <a
              className="inline-action highlight-source"
              href={`https://soundcloud.com/search?${new URLSearchParams({ q: options.query })}`}
              target="_blank"
              rel="noopener"
            >
              Search SoundCloud <ArrowUpRight size={14} aria-hidden="true" />
            </a>
          </>
        )}
      </div>
      {options.links.length > 0 && <p>Listening links from MusicBrainz.</p>}
    </div>
  );
}

function timestamp(seconds: number) {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

export function CatalogSourceLink({
  record,
  compact,
}: {
  record: HighlightRecord;
  compact?: boolean;
}) {
  return (
    <a
      className="inline-action highlight-source"
      href={record.sourceUrl}
      target="_blank"
      rel="noopener"
    >
      {compact ? "Open source" : `Open on ${record.sourceName}`}{" "}
      <ArrowUpRight size={14} aria-hidden="true" />
    </a>
  );
}

export function AudioHighlight({ runId, record }: { runId: string; record: HighlightRecord }) {
  const [clip, setClip] = useState<{ url: string; info: HighlightInfo }>();
  const [busy, setBusy] = useState(false);
  const [options, setOptions] = useState<ListeningOptions>();
  const [notice, setNotice] = useState("");
  const [archiveOpen, setArchiveOpen] = useState(false);
  const request = useRef<AbortController | null>(null);
  const objectUrl = useRef<string | undefined>(undefined);
  const started = useRef(false);
  const findable = canFindListeningOptions(record);
  const archive = record.sourceName === "Internet Archive";
  const archivePlayer = archivePlayerUrl(record);

  useEffect(
    () => () => {
      request.current?.abort();
      request.current = null;
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
      objectUrl.current = undefined;
    },
    []
  );

  async function load() {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setNotice("");
    setOptions(undefined);
    try {
      const params = new URLSearchParams({ node: record.id });
      const response = await fetch(`/api/investigations/${runId}/highlight?${params}`, {
        signal: controller.signal,
      });
      if (!response.ok) {
        const error = await response.json().catch(() => null);
        throw new Error(error?.message ?? "The highlight is temporarily unavailable.");
      }
      if (response.headers.get("Content-Type")?.includes("application/json")) {
        const result: ListeningOptions = await response.json();
        if (!controller.signal.aborted) setOptions(result);
        return;
      }
      const encoded = response.headers.get("X-Crypt-Highlight");
      if (!encoded) throw new Error("Crypt did not receive this highlight's source information.");
      const info: HighlightInfo = JSON.parse(decodeURIComponent(encoded));
      const blob = await response.blob();
      if (controller.signal.aborted) return;
      const url = URL.createObjectURL(blob);
      objectUrl.current = url;
      started.current = false;
      setClip({ url, info });
    } catch (error) {
      if (!controller.signal.aborted) {
        if (archive)
          setNotice(error instanceof Error ? error.message : "The highlight is unavailable.");
        else setOptions({ links: [], query: record.name, temporary: true });
      }
    } finally {
      if (request.current === controller) request.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  function playWhenReady(event: SyntheticEvent<HTMLAudioElement>) {
    if (started.current) return;
    started.current = true;
    void event.currentTarget.play().catch(() => {});
  }

  if (record.sourceName === "Bandcamp" && ["Track", "Release"].includes(record.kind))
    return <BandcampPlayer key={record.sourceUrl} url={record.sourceUrl} />;
  if (!findable) return <CatalogSourceLink record={record} />;
  return (
    <div className="audio-highlight">
      <div className="highlight-actions">
        {archivePlayer && (
          <button
            type="button"
            className="highlight-play"
            aria-expanded={archiveOpen}
            onClick={() => setArchiveOpen((open) => !open)}
          >
            {!archiveOpen && <Play size={14} aria-hidden="true" />}
            {archiveOpen ? "Close Archive player" : "Play here with Internet Archive"}
          </button>
        )}
        {clip ? (
          <span className="studio-label">
            <AudioLines size={15} aria-hidden="true" /> Crypt highlight
          </span>
        ) : (
          (!options || options.temporary) && (
            <button type="button" className="highlight-play" onClick={load} disabled={busy}>
              <Search size={14} aria-hidden="true" />
              {busy
                ? "Checking audio…"
                : options?.temporary
                  ? "Check again"
                  : archive
                    ? "Find a highlight"
                    : "Find audio"}
            </button>
          )
        )}
        <CatalogSourceLink record={record} />
      </div>
      {archivePlayer && archiveOpen && (
        <iframe
          className="archive-player"
          src={archivePlayer}
          width="100%"
          height={300}
          title={`Internet Archive player for ${record.name}`}
          referrerPolicy="strict-origin-when-cross-origin"
        />
      )}
      {notice && (
        <p role="status" className="muted text-sm">
          {notice}
        </p>
      )}
      {options &&
        (archivePlayer && !options.links.length ? (
          <p role="status" className="highlight-caption">
            A short highlight is unavailable. The Archive player can play the original recording.
          </p>
        ) : (
          <ListeningDestinations options={options} />
        ))}
      {clip && (
        <div className="highlight-player">
          <p className="highlight-title">
            <bdi>{clip.info.track}</bdi>
            {clip.info.artist && (
              <>
                {" "}
                · <bdi>{clip.info.artist}</bdi>
              </>
            )}
          </p>
          <audio
            className="highlight-audio"
            aria-label={`Highlight from ${clip.info.track}`}
            controls
            preload="auto"
            src={clip.url}
            onCanPlay={playWhenReady}
            onPlay={(event) => {
              const current = event.currentTarget;
              document.querySelectorAll<HTMLAudioElement>(".highlight-audio").forEach((player) => {
                if (player !== current) player.pause();
              });
            }}
            onError={() =>
              setNotice(
                "This browser could not play the highlight. Open the original recording instead."
              )
            }
          />
          <div className="highlight-caption">
            <span>
              {timestamp(clip.info.start)} in the recording ·{" "}
              {clip.info.duration.toFixed(clip.info.duration % 1 ? 1 : 0)}s excerpt
            </span>
            <span>
              {clip.info.matched ? "Matched by title and artist · " : ""}Analyzed first{" "}
              {timestamp(clip.info.scanned)}
            </span>
            <div className="highlight-actions">
              <a
                className="inline-action"
                href={clip.info.sourceUrl}
                target="_blank"
                rel="noopener"
              >
                Original Archive recording
              </a>
              <a
                className="inline-action"
                href={clip.info.licenseUrl}
                target="_blank"
                rel="noopener"
              >
                License
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
