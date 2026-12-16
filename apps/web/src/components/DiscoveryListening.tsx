"use client";

import { classifyPlatformUrl, type ListeningLink } from "@crypt/source-adapters";
import { ArrowUpRight } from "lucide-react";
import { useEffect, useState } from "react";
import { apiRequest, describeError } from "@/lib/client-api";
import {
  archiveEmbedUrl,
  musicBrainzListeningRecord,
  type DiscoveryRecord,
} from "@/lib/discovery-record";
import { ArchivePlayerFrame } from "./ArchivePlayerFrame";
import { BandcampPlayer } from "./BandcampPlayer";
import { ListeningSearchLinks } from "./ListeningSearchLinks";

export function canListenToDiscovery(find: DiscoveryRecord) {
  return Boolean(
    archiveEmbedUrl(find.url) ||
    musicBrainzListeningRecord(find.evidence.url) ||
    musicBrainzListeningRecord(find.url)?.kind === "artist"
  );
}

type ListeningResult = { links: ListeningLink[]; fromArtist?: boolean };

function CatalogListeningLinks({
  url,
  artist,
  searchQuery,
}: {
  url: string;
  artist?: string;
  searchQuery: string;
}) {
  const [state, setState] = useState<ListeningResult | { error: string }>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ url });
    if (artist) params.set("artist", artist);
    void apiRequest<ListeningResult>(
      `/api/discover/listen?${params}`,
      "GET",
      undefined,
      controller.signal
    )
      .then((result) => {
        if (!controller.signal.aborted) setState(result);
      })
      .catch((error) => {
        if (!controller.signal.aborted) setState({ error: describeError(error) });
      });
    return () => controller.abort();
  }, [url, artist, attempt]);

  if (!state)
    return (
      <p className="muted text-sm" role="status">
        Checking listening links…
      </p>
    );
  if ("error" in state)
    return (
      <div className="highlight-actions">
        <p className="muted text-sm" role="status">
          {state.error}
        </p>
        <button
          className="button"
          type="button"
          onClick={() => {
            setState(undefined);
            setAttempt((n) => n + 1);
          }}
        >
          Try again
        </button>
        <ListeningSearchLinks query={searchQuery} />
      </div>
    );
  if (!state.links.length)
    return (
      <div className="space-y-2">
        <p className="muted text-sm" role="status">
          No verified listening link was found for this find.
        </p>
        <ListeningSearchLinks query={searchQuery} />
      </div>
    );

  const bandcamp = state.links.find(
    ({ service, url }) =>
      service === "Bandcamp" && /\/(?:track|album)\//u.test(new URL(url).pathname)
  );
  return (
    <div className="space-y-2">
      {state.fromArtist && (
        <p className="muted text-sm">Listening links from the artist’s catalog profile.</p>
      )}
      {bandcamp && <BandcampPlayer url={bandcamp.url} />}
      <div className="highlight-actions">
        {state.links
          .filter((link) => link !== bandcamp)
          .map(({ service, url }) => (
            <a
              className="inline-action highlight-source"
              key={url}
              href={url}
              target="_blank"
              rel="noopener"
            >
              Listen on {service} <ArrowUpRight size={14} aria-hidden="true" />
            </a>
          ))}
      </div>
    </div>
  );
}

export function DiscoveryListening({ find }: { find: DiscoveryRecord }) {
  const archive = archiveEmbedUrl(find.url);
  if (archive) return <ArchivePlayerFrame url={archive} name={find.name} />;
  const evidence = musicBrainzListeningRecord(find.evidence.url);
  const artist = musicBrainzListeningRecord(find.url)?.kind === "artist" ? find.url : undefined;
  const url = evidence ? find.evidence.url : artist;
  if (!url) return null;
  return (
    <div className="space-y-2">
      {evidence && (
        <p className="muted text-sm">
          From the catalog credit for <bdi>{find.evidence.name}</bdi>
        </p>
      )}
      <CatalogListeningLinks
        key={url}
        url={url}
        artist={evidence && evidence.kind !== "artist" ? artist : undefined}
        searchQuery={
          find.name === find.evidence.name ? find.name : `${find.name} ${find.evidence.name}`
        }
      />
    </div>
  );
}

export function SavedDiscoveryListening({ find }: { find: DiscoveryRecord }) {
  const [open, setOpen] = useState(false);
  if (!canListenToDiscovery(find)) return null;
  return (
    <div className="space-y-2">
      <button
        className="highlight-play"
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {open ? "Close listening options" : "Listen"}
      </button>
      {open && <DiscoveryListening find={find} />}
    </div>
  );
}

export function PublicCatalogListening({ url, name }: { url: string; name: string }) {
  const [open, setOpen] = useState(false);
  const archive = archiveEmbedUrl(url);
  const destination = classifyPlatformUrl(url);
  const bandcamp =
    destination?.platform === "Bandcamp" && ["release", "track"].includes(destination.pageKind)
      ? destination.url
      : undefined;
  const musicBrainz = musicBrainzListeningRecord(url);
  const soundCloud =
    destination?.platform === "SoundCloud" && ["release", "track"].includes(destination.pageKind)
      ? `https://w.soundcloud.com/player/?${new URLSearchParams({ url: destination.url, auto_play: "false" })}`
      : undefined;
  if (bandcamp) return <BandcampPlayer url={bandcamp} />;
  if (!archive && !musicBrainz && !soundCloud) return null;
  return (
    <div className="space-y-2">
      <button
        className="highlight-play"
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {open ? "Close listening options" : "Listen to source"}
      </button>
      {open &&
        (archive ? (
          <ArchivePlayerFrame url={archive} name={name} />
        ) : soundCloud ? (
          <iframe
            className="block border-0"
            src={soundCloud}
            width="100%"
            height={166}
            title={`SoundCloud player for ${name}`}
            referrerPolicy="no-referrer"
          />
        ) : (
          <CatalogListeningLinks url={url} searchQuery={name} />
        ))}
    </div>
  );
}
