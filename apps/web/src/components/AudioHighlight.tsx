"use client";

import type { ListeningLink } from "@crypt/source-adapters";
import { ArrowUpRight, Play, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { archiveEmbedUrl } from "@/lib/discovery-record";
import { ArchivePlayerFrame } from "./ArchivePlayerFrame";
import { BandcampPlayer } from "./BandcampPlayer";
import { RecordDeck } from "./RecordDeck";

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
  release?: string;
  start: number;
  duration: number;
  sourceUrl: string;
  licenseUrl: string;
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
            : "No verified listening link was found. Try a search below."}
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

export function CatalogSourceLink({
  record,
  compact,
  label,
}: {
  record: HighlightRecord;
  compact?: boolean;
  label?: string;
}) {
  return (
    <a
      className="inline-action highlight-source"
      href={record.sourceUrl}
      target="_blank"
      rel="noopener"
    >
      {label ?? (compact ? "Open source" : `Open on ${record.sourceName}`)}{" "}
      <ArrowUpRight size={14} aria-hidden="true" />
    </a>
  );
}

export function AudioHighlight({ runId, record }: { runId: string; record: HighlightRecord }) {
  return <RecordHighlight key={JSON.stringify([runId, record.id])} runId={runId} record={record} />;
}

function RecordHighlight({ runId, record }: { runId: string; record: HighlightRecord }) {
  const [clip, setClip] = useState<{ url: string; info: HighlightInfo }>();
  const [busy, setBusy] = useState(false);
  const [options, setOptions] = useState<ListeningOptions>();
  const [notice, setNotice] = useState("");
  const [archiveOpen, setArchiveOpen] = useState(false);
  const request = useRef<AbortController | null>(null);
  const objectUrl = useRef<string | undefined>(undefined);
  const findable = canFindListeningOptions(record);
  const archive = record.sourceName === "Internet Archive";
  const archivePlayer =
    archive && canRequestHighlight(record) ? archiveEmbedUrl(record.sourceUrl) : undefined;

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
            {archiveOpen ? "Close Archive player" : "Show original player"}
          </button>
        )}
        {!clip && (!options || options.temporary) && (
          <button type="button" className="highlight-play" onClick={load} disabled={busy}>
            <Search size={14} aria-hidden="true" />
            {busy
              ? "Checking audio…"
              : options?.temporary
                ? "Check again"
                : archive
                  ? "Try a short highlight"
                  : "Check listening links"}
          </button>
        )}
        <CatalogSourceLink
          record={record}
          label={archivePlayer ? "Listen on Internet Archive" : undefined}
        />
      </div>
      {archivePlayer && archiveOpen && (
        <ArchivePlayerFrame url={archivePlayer} name={record.name} />
      )}
      {notice && (
        <p role="status" className="muted text-sm">
          {notice}
        </p>
      )}
      {options &&
        (archivePlayer && !options.links.length ? (
          <p role="status" className="highlight-caption">
            No short highlight found. Listen to the original on Internet Archive.
          </p>
        ) : (
          <ListeningDestinations options={options} />
        ))}
      {clip && (
        <RecordDeck
          key={clip.url}
          audioUrl={clip.url}
          title={clip.info.track}
          artist={clip.info.artist}
          release={clip.info.release}
          sourceUrl={clip.info.sourceUrl}
          licenseUrl={clip.info.licenseUrl}
          start={clip.info.start}
          excerptSeconds={clip.info.duration}
        />
      )}
    </div>
  );
}
