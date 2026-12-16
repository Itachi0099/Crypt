"use client";

import { AudiusListening } from "./AudiusListening";
import type { ArchiveTrack, CatalogLink } from "@crypt/source-adapters";
import { ArrowUpRight, Search, Radio } from "lucide-react";
import Link from "next/link";
import { knownGenre, starterGenres, suggestedGenre } from "@/lib/genre-search";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { AudioInput } from "@/lib/browser-audio";
import { apiRequest, describeError } from "@/lib/client-api";
import {
  discoverySources,
  sourceNames,
  type CatalogSource,
  type DiscoveryItem,
  type SearchKind,
  type SourceResults,
} from "@/lib/discovery-sources";
import {
  archiveTrail,
  artistTrail,
  discoveryFinds,
  type ArchiveTrail,
} from "@/lib/discovery-finds";
import { PlatformLookup } from "./PlatformLookup";
import { ExcavateButton } from "./ExcavateButton";
import { AudioLab, maxCandidates, trackKey } from "./AudioLab";
import { DiscoveryFinds } from "./DiscoveryFinds";

type Query = {
  q: string;
  kind: SearchKind;
  by?: CatalogLink["kind"] | "archive-credit";
  id?: string;
  audio?: boolean;
};
type TrackList = { tracks?: ArchiveTrack[]; error?: string };

export function DiscoveryExplorer({
  platformUrl,
  initialArtist = "",
  discogsSearch,
}: {
  platformUrl?: string;
  initialArtist?: string;
  discogsSearch: boolean;
}) {
  const [query, setQuery] = useState(initialArtist);
  const [kind, setKind] = useState<SearchKind>(initialArtist ? "artist" : "release");
  const [audioOnly, setAudioOnly] = useState(false);
  const [explicitKind, setExplicitKind] = useState(Boolean(initialArtist));
  const [current, setCurrent] = useState<Query>();
  const [sources, setSources] = useState<SourceResults[]>([]);
  const [trail, setTrail] = useState<{ pivot: ArchiveTrail; items: DiscoveryItem[] }>();
  const [catalogFilter, setCatalogFilter] = useState<CatalogSource | "all">("all");
  const [pending, setPending] = useState<CatalogSource[]>([]);
  const loading = pending.length > 0;
  const [loadError, setLoadError] = useState("");
  const [tracksByItem, setTracksByItem] = useState<Record<string, TrackList>>({});
  const [openItems, setOpenItems] = useState<string[]>([]);
  const [reference, setReference] = useState<AudioInput>();
  const [candidates, setCandidates] = useState<ArchiveTrack[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [queuing, setQueuing] = useState(false);
  const [queueMessage, setQueueMessage] = useState("");
  const currentSearch = useRef<AbortController | null>(null);
  const outstandingTracks = useRef(new Map<string, Promise<ArchiveTrack[]>>());

  useEffect(() => () => currentSearch.current?.abort(), []);

  async function search(input: Query, retrySource?: CatalogSource) {
    currentSearch.current?.abort();
    const controller = new AbortController();
    currentSearch.current = controller;
    setLoadError("");
    if (!retrySource) {
      setSources([]);
      setTrail(undefined);
      setCatalogFilter("all");
    }
    setCurrent(input);
    const params = new URLSearchParams({ q: input.q, kind: input.kind });
    if (input.by) params.set("by", input.by);
    if (input.id) params.set("id", input.id);
    if (input.audio) params.set("audio", "1");
    const selected = retrySource
      ? [retrySource]
      : discoverySources(input.kind, input.by, discogsSearch);
    setPending(selected);

    await Promise.all(
      selected.map(async (source) => {
        const name = sourceNames[source];
        const query = new URLSearchParams(params);
        query.set("source", source);
        let result: SourceResults;
        try {
          const data = await apiRequest<{ sources: SourceResults[] }>(
            `/api/discover?${query}`,
            "GET",
            undefined,
            controller.signal
          );
          result = data.sources.find(({ source }) => source === name) ?? {
            source: name,
            items: [],
          };
        } catch (error) {
          result = { source: name, items: [], error: describeError(error) };
        }
        if (controller.signal.aborted) return;
        setSources((previous) => [...previous.filter(({ source }) => source !== name), result]);
        setPending((previous) => previous.filter((catalog) => catalog !== source));
        if (!retrySource && input.q && !input.by && input.kind !== "genre") {
          const pivot =
            source === "archive"
              ? archiveTrail(result.items, input.q)
              : source === "musicbrainz" && input.kind === "artist"
                ? artistTrail(result.items, input.q)
                : undefined;
          if (pivot) void followArchiveTrail(pivot, Boolean(input.audio), controller.signal);
        }
      })
    );
  }

  async function followArchiveTrail(pivot: ArchiveTrail, audio: boolean, signal: AbortSignal) {
    const params = new URLSearchParams({ source: "archive", kind: "archive", q: pivot.term });
    if (pivot.by === "credit") params.set("by", "archive-credit");
    if (audio) params.set("audio", "1");
    try {
      const { sources } = await apiRequest<{ sources: SourceResults[] }>(
        `/api/discover?${params}`,
        "GET",
        undefined,
        signal
      );
      const archive = sources.find(({ source }) => source === "Internet Archive");
      if (!signal.aborted && archive?.items.length) setTrail({ pivot, items: archive.items });
    } catch {
      // The main search results stay available when a follow-up cannot finish.
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const q = query.trim();
    if (!q && (kind !== "archive" || !audioOnly)) {
      setLoadError("Enter an artist, release, label, or genre.");
      return;
    }
    const genre = !explicitKind && kind === "release" && !audioOnly ? knownGenre(q) : undefined;
    if (genre) {
      follow({ q: genre, kind: "genre" });
      return;
    }
    void search({ q, kind, audio: audioOnly && (kind === "archive" || kind === "release") });
  }

  function follow(input: Query) {
    setQuery(input.q);
    setKind(input.kind);
    setExplicitKind(true);
    setAudioOnly(Boolean(input.audio));
    void search(input);
  }

  async function tracksFor(item: string) {
    const saved = tracksByItem[item]?.tracks;
    if (saved) return saved;
    const active = outstandingTracks.current.get(item);
    if (active) return active;
    setTracksByItem((previous) => ({ ...previous, [item]: {} }));
    const operation = apiRequest<{ tracks: ArchiveTrack[] }>(
      `/api/archive/tracks?${new URLSearchParams({ item })}`
    )
      .then(({ tracks }) => {
        setTracksByItem((previous) => ({ ...previous, [item]: { tracks } }));
        return tracks;
      })
      .catch((error: unknown) => {
        setTracksByItem((previous) => ({ ...previous, [item]: { error: describeError(error) } }));
        throw error;
      })
      .finally(() => outstandingTracks.current.delete(item));
    outstandingTracks.current.set(item, operation);
    return operation;
  }

  function toggleTracks(item: string) {
    if (openItems.includes(item)) {
      setOpenItems((previous) => previous.filter((value) => value !== item));
      return;
    }
    setOpenItems((previous) => [...previous, item]);
    void tracksFor(item).catch(() => {});
  }

  function appendTracks(tracks: ArchiveTrack[]) {
    setCandidates((previous) => {
      const unique = new Map(previous.map((track) => [trackKey(track), track]));
      for (const track of tracks) {
        if (reference?.type === "archive" && trackKey(reference.track) === trackKey(track))
          continue;
        unique.set(trackKey(track), track);
      }
      return [...unique.values()].slice(0, maxCandidates);
    });
  }

  function chooseReference(input?: AudioInput) {
    setReference(input);
    if (input?.type === "archive") {
      setCandidates((previous) =>
        previous.filter((track) => trackKey(track) !== trackKey(input.track))
      );
    }
  }

  const audioReleases = sources.flatMap(({ items }) =>
    items.filter(({ archivedReleaseId, licenseUrl }) => archivedReleaseId && licenseUrl)
  );

  const catalogs = current ? discoverySources(current.kind, current.by, discogsSearch) : [];
  const visibleResults = sources.filter(
    ({ source }) => catalogFilter === "all" || source === sourceNames[catalogFilter]
  );

  const hasResults = sources.some(({ items }) => items.length > 0);

  async function autoQueue() {
    setQueuing(true);
    setQueueMessage("");
    const loaded: ArchiveTrack[] = [];
    const chosen = new Set(candidates.map(trackKey));
    if (reference?.type === "archive") chosen.add(trackKey(reference.track));
    const remaining = maxCandidates - candidates.length;

    for (const release of audioReleases.slice(0, 12)) {
      if (loaded.length >= remaining) break;
      const tracks = await tracksFor(release.archivedReleaseId!).catch(() => []);
      const track = tracks.find((entry) => !chosen.has(trackKey(entry)));
      if (!track) continue;
      chosen.add(trackKey(track));
      loaded.push(track);
    }

    appendTracks(loaded);
    setQueueMessage(
      loaded.length
        ? `Queued ${loaded.length} ${loaded.length === 1 ? "recording" : "recordings"}.`
        : "No additional compatible recordings in these results."
    );
    setQueuing(false);
  }

  const correction = (kind === "release" || kind === "genre") && suggestedGenre(query);
  return (
    <div className="space-y-6">
      <header className="catalog-page-heading flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <p className="studio-label">
            <Radio size={15} aria-hidden="true" /> Live catalogs
          </p>
          <h1 className="page-title">Discover underground music</h1>
          <p className="muted">
            Start with a genre, an artist, or a release. Follow catalog connections once you find
            something you want to dig into.
          </p>
        </div>
        <a
          className="inline-action flex items-center gap-1 text-sm"
          href="https://github.com/Itachi0099/Crypt/issues/new?template=suggest-source.yml"
          target="_blank"
          rel="noopener"
        >
          Suggest a source or correction <ArrowUpRight size={14} aria-hidden="true" />
        </a>
      </header>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_350px] xl:items-start">
        <div className="min-w-0 space-y-4">
          {platformUrl && <PlatformLookup initialUrl={platformUrl} />}
          <section
            className="panel catalog-search-panel space-y-4"
            aria-label="Search live catalogs"
          >
            {initialArtist && (
              <p className="muted">
                From Taste Map. Look for a release or credit you recognize; a matching name alone
                doesn’t verify an artist.
              </p>
            )}
            {!initialArtist && (
              <div className="space-y-3" aria-label="Start with a genre or trail">
                <p className="studio-label">Pick a genre</p>
                <div className="flex flex-wrap gap-2">
                  {starterGenres.map((genre) => (
                    <button
                      key={genre}
                      type="button"
                      className="button"
                      aria-pressed={current?.kind === "genre" && current.q === genre}
                      onClick={() => follow({ q: genre, kind: "genre" })}
                    >
                      {genre}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
                  <Link className="inline-action" href="/taste-map#taste-preset-title">
                    Try a real trail
                  </Link>
                  <a
                    className="inline-action"
                    href="https://archive.org/details/YkYk017"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Listen on Internet Archive · sgnl_fltr · Mtnada E.P.{" "}
                    <ArrowUpRight size={14} aria-hidden="true" className="inline" />
                  </a>
                </div>
              </div>
            )}
            <form className="space-y-3" onSubmit={submit}>
              <div className="flex flex-wrap items-end gap-2">
                <label className="field min-w-48 flex-1">
                  Catalog search
                  <input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Try hard techno or Exalot"
                    maxLength={120}
                  />
                </label>
                <label className="field">
                  Search type
                  <select
                    value={kind}
                    onChange={(event) => {
                      setExplicitKind(true);
                      setKind(event.target.value as SearchKind);
                    }}
                  >
                    <option value="release">Releases</option>
                    <option value="genre">Genre / style</option>
                    <option value="artist">Artists</option>
                    <option value="track">Tracks</option>
                    <option value="label">Labels</option>
                    <option value="archive">Archived netlabels</option>
                  </select>
                </label>
                <button
                  className="button button-primary"
                  disabled={
                    loading &&
                    query.trim() === current?.q &&
                    kind === current?.kind &&
                    audioOnly === Boolean(current.audio)
                  }
                >
                  <Search size={14} aria-hidden="true" className="mr-2" />
                  {loading ? "Searching…" : "Search live catalogs"}
                </button>
              </div>
              {correction && (
                <button
                  type="button"
                  className="button"
                  onClick={() => follow({ q: correction, kind: "genre" })}
                >
                  Did you mean {correction}?
                </button>
              )}
              {kind === "genre" && (
                <p className="muted text-sm">
                  Matches come from Internet Archive netlabel tags, not titles or inferred sound.
                </p>
              )}
              {(kind === "archive" || kind === "release") && (
                <label className="flex items-center gap-2 text-sm text-zinc-300">
                  <input
                    className="accent-emerald-300"
                    type="checkbox"
                    checked={audioOnly}
                    onChange={(event) => setAudioOnly(event.target.checked)}
                  />
                  Show Archive releases eligible for audio analysis
                </label>
              )}
            </form>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="button"
                onClick={() => follow({ q: "", kind: "archive", audio: true })}
              >
                Browse audio-ready netlabels
              </button>
              {current?.by && (
                <button
                  type="button"
                  className="button"
                  onClick={() => follow({ q: current.q, kind: "release" })}
                >
                  Search all releases by name
                </button>
              )}
            </div>
          </section>
          {current?.kind !== "genre" && <DiscoveryFinds finds={discoveryFinds(sources, trail)} />}
          {!platformUrl && current?.kind !== "genre" && <PlatformLookup />}
          {catalogs.length > 1 && (
            <div
              className="flex flex-wrap gap-2"
              role="group"
              aria-label="Filter results by catalog"
            >
              <button
                type="button"
                className="button"
                aria-pressed={catalogFilter === "all"}
                onClick={() => setCatalogFilter("all")}
              >
                All catalogs
              </button>
              {catalogs.map((source) => (
                <button
                  type="button"
                  className="button"
                  key={source}
                  aria-pressed={catalogFilter === source}
                  onClick={() => setCatalogFilter(source)}
                >
                  {sourceNames[source]}
                </button>
              ))}
            </div>
          )}
          <div className="space-y-4">
            <p role="status" className="sr-only">
              {!current
                ? ""
                : loading
                  ? hasResults
                    ? "Results are ready. More catalogs are still being checked."
                    : "Checking catalogs."
                  : hasResults
                    ? "Catalog search complete. Results are ready."
                    : "Catalog search complete. No results available."}
            </p>
            {loading && (
              <p className="muted">
                {hasResults ? "Results are ready. Still checking " : "Checking "}
                {pending.map((source) => sourceNames[source]).join(", ")}…
              </p>
            )}
            {loadError && (
              <p role="alert" className="text-red-300">
                {loadError}
              </p>
            )}
            {current?.by === "archive-credit" && (
              <ExcavateButton catalog={{ provider: "archive-credit", name: current.q }}>
                Excavate this artist credit
              </ExcavateButton>
            )}
            {audioReleases.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className="button"
                  onClick={autoQueue}
                  disabled={analyzing || queuing || candidates.length >= maxCandidates}
                >
                  {queuing ? "Checking recordings…" : "Queue recordings from search"}
                </button>
                {queueMessage && (
                  <span role="status" className="text-sm text-emerald-300">
                    {queueMessage}
                  </span>
                )}
                <a className="inline-action text-sm" href="#audio-lab">
                  Go to audio analysis
                </a>
              </div>
            )}
            {visibleResults.map(({ source, items, error }) => (
              <section key={source} className="catalog-results space-y-3">
                <h2 className="section-title">{source}</h2>
                {error && (
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm text-amber-300">{error}</p>
                    {current && (
                      <button
                        type="button"
                        className="button"
                        disabled={loading}
                        onClick={() => {
                          const id = catalogs.find((catalog) => sourceNames[catalog] === source);
                          if (id) void search(current, id);
                        }}
                      >
                        Retry {source}
                      </button>
                    )}
                  </div>
                )}
                {!error && !items.length && (
                  <p className="muted text-sm">
                    {current?.kind === "genre"
                      ? `No releases tagged “${current.q}” turned up in the Archive netlabels we searched. Try a broader style or pick a genre above.`
                      : "No matches in this source."}
                  </p>
                )}
                {items.map((item) => {
                  const itemId = item.archivedReleaseId;
                  const tracks = itemId ? tracksByItem[itemId] : undefined;
                  const opened = itemId && openItems.includes(itemId);
                  return (
                    <article key={item.id} className="panel space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h3 className="text-lg font-semibold">
                            <bdi>{item.name}</bdi>
                          </h3>
                          <p className="muted text-sm">
                            {[item.credits.join(", "), item.date?.slice(0, 10), item.description]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        </div>
                        <span className="tag">
                          {item.licenseUrl ? "Audio eligible" : item.kind}
                        </span>
                      </div>
                      {current?.kind === "genre" &&
                        source === sourceNames.archive &&
                        item.tags[0] && (
                          <p className="muted text-sm">
                            Tagged <bdi>{item.tags[0]}</bdi> by Internet Archive.
                          </p>
                        )}
                      {item.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {[...new Set(item.tags)].map((tag) => (
                            <button
                              type="button"
                              className="tag hover:border-emerald-400"
                              key={tag}
                              onClick={() =>
                                follow({ q: tag.slice(0, 120), kind: "archive", audio: audioOnly })
                              }
                            >
                              {tag}
                            </button>
                          ))}
                        </div>
                      )}
                      <div className="flex flex-wrap items-center gap-2">
                        {item.source === "Audius" ? (
                          <AudiusListening item={item} />
                        ) : (
                          <a
                            href={item.url}
                            className="inline-action text-sm"
                            target="_blank"
                            rel="noreferrer"
                          >
                            {itemId ? "Listen on Internet Archive" : "Open source record"}
                          </a>
                        )}
                        {item.source === "MusicBrainz" && (
                          <ExcavateButton
                            catalog={{ provider: "musicbrainz", kind: item.kind, id: item.id }}
                          />
                        )}
                        {item.source === "Discogs" && item.kind !== "track" && (
                          <ExcavateButton
                            catalog={{ provider: "platform", kind: item.kind, url: item.url }}
                          />
                        )}
                        {itemId && (
                          <ExcavateButton catalog={{ provider: "archive", item: itemId }}>
                            Excavate release
                          </ExcavateButton>
                        )}
                        {item.related.map((link) => (
                          <button
                            type="button"
                            key={link.id}
                            className="button"
                            onClick={() =>
                              follow({
                                q: link.name.slice(0, 120),
                                kind: "release",
                                by: link.kind,
                                id: link.id,
                              })
                            }
                          >
                            {item.kind === "release"
                              ? `${link.kind === "label" ? "Label" : "Artist"} releases · ${link.name}`
                              : "Browse releases"}
                          </button>
                        ))}
                        {itemId &&
                          item.credits.map((credit) => (
                            <button
                              type="button"
                              key={credit}
                              className="button"
                              onClick={() =>
                                follow({
                                  q: credit.slice(0, 120),
                                  kind: "archive",
                                  by: "archive-credit",
                                  audio: audioOnly,
                                })
                              }
                            >
                              More by {credit}
                            </button>
                          ))}
                        {itemId && (
                          <button
                            type="button"
                            className="button"
                            aria-expanded={Boolean(opened)}
                            onClick={() => toggleTracks(itemId)}
                          >
                            Audio recordings
                          </button>
                        )}
                      </div>
                      {opened && (
                        <div className="space-y-2 border-t border-zinc-800 pt-3">
                          {!tracks?.tracks && !tracks?.error && (
                            <p className="muted text-sm">Checking recording formats and license…</p>
                          )}
                          {tracks?.error && (
                            <p role="alert" className="text-sm text-red-300">
                              {tracks.error}
                            </p>
                          )}
                          {tracks?.tracks?.length === 0 && (
                            <p className="muted text-sm">
                              No compatible recordings with a supported open license and a file size
                              up to 16 MB.
                            </p>
                          )}
                          {tracks?.tracks?.map((track) => {
                            const key = trackKey(track);
                            const chosen =
                              reference?.type === "archive" && trackKey(reference.track) === key;
                            const queued = candidates.some((entry) => trackKey(entry) === key);
                            return (
                              <div
                                className="evidence flex flex-wrap items-center justify-between gap-2"
                                key={key}
                              >
                                <div className="min-w-0">
                                  <p className="break-words font-medium">{track.title}</p>
                                  <p className="muted text-xs">
                                    {track.creator && `${track.creator} · `}
                                    {(track.bytes / 1048576).toFixed(1)} MB ·{" "}
                                    <a
                                      className="inline-action"
                                      href={track.licenseUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                    >
                                      License
                                    </a>
                                  </p>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                  <ExcavateButton
                                    catalog={{
                                      provider: "archive",
                                      item: track.archiveId,
                                      file: track.file,
                                    }}
                                  >
                                    Excavate track
                                  </ExcavateButton>
                                  <button
                                    type="button"
                                    className="button"
                                    disabled={analyzing || queuing || chosen}
                                    onClick={() => chooseReference({ type: "archive", track })}
                                  >
                                    {chosen ? "Reference selected" : "Use as reference"}
                                  </button>
                                  <button
                                    type="button"
                                    className="button"
                                    disabled={
                                      analyzing ||
                                      queuing ||
                                      chosen ||
                                      queued ||
                                      candidates.length >= maxCandidates
                                    }
                                    onClick={() => appendTracks([track])}
                                  >
                                    {queued ? "Queued" : "Add candidate"}
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </article>
                  );
                })}
              </section>
            ))}
          </div>
        </div>
        <AudioLab
          reference={reference}
          candidates={candidates}
          onReference={chooseReference}
          onRemove={(track) =>
            setCandidates((previous) =>
              previous.filter((entry) => trackKey(entry) !== trackKey(track))
            )
          }
          busy={analyzing}
          onBusy={setAnalyzing}
        />
      </div>
    </div>
  );
}
