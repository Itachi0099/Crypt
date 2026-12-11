"use client";

import type { LiveResult, PlatformDestination } from "@crypt/source-adapters";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { apiRequest, describeError } from "@/lib/client-api";
import type { PlatformPreview } from "@/lib/platform-provider";
import { ExcavateButton } from "./ExcavateButton";

type PlatformLookupResponse = {
  destination: PlatformDestination;
  matches: LiveResult[];
  preview: PlatformPreview | null;
  catalogError?: string;
  previewError?: string;
};
type Source = "discogs" | "soundcloud";

function DiscogsExcavateButton({ destination }: { destination: PlatformDestination }) {
  if (
    destination.platform !== "Discogs" ||
    !["profile", "label", "release", "master"].includes(destination.pageKind)
  )
    return null;
  const kind =
    destination.pageKind === "profile"
      ? "artist"
      : destination.pageKind === "label"
        ? "label"
        : "release";
  return (
    <ExcavateButton catalog={{ provider: "platform", kind, url: destination.url }}>
      Excavate on Discogs
    </ExcavateButton>
  );
}

function PlatformAttribution({ result }: { result: PlatformPreview }) {
  return (
    <div className="space-y-1">
      <p className="font-semibold">
        <bdi>{result.title}</bdi>
      </p>
      {((result.uploader ?? result.credit) || result.year) && (
        <p className="muted text-sm">
          {[result.uploader ?? result.credit, result.year].filter(Boolean).join(" · ")}
        </p>
      )}
      <a
        className="inline-action text-sm"
        href={result.destination.url}
        target="_blank"
        rel="noopener"
      >
        {result.destination.platform === "Discogs"
          ? "Data provided by Discogs."
          : "Open on SoundCloud"}
      </a>
    </div>
  );
}

export function SoundCloudSourcePreview({ url }: { url: string }) {
  const [preview, setPreview] = useState<PlatformPreview>();
  const [message, setMessage] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ url, mode: "preview" });
    void apiRequest<PlatformLookupResponse>(
      `/api/discover/platforms?${params}`,
      "GET",
      undefined,
      controller.signal
    )
      .then((result) => {
        if (controller.signal.aborted) return;
        if (result.preview) setPreview(result.preview);
        else setMessage(result.previewError ?? "Open SoundCloud to view this page.");
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setMessage(describeError(error));
      });
    return () => controller.abort();
  }, [url, attempt]);

  if (preview)
    return (
      <div className="evidence">
        <PlatformAttribution result={preview} />
      </div>
    );
  if (!message)
    return (
      <p role="status" className="muted text-sm">
        Loading SoundCloud preview…
      </p>
    );
  return (
    <div className="space-y-2">
      <p role="status" className="muted text-sm">
        {message}
      </p>
      <button
        type="button"
        className="inline-action"
        onClick={() => {
          setMessage("");
          setAttempt((previous) => previous + 1);
        }}
      >
        Retry SoundCloud preview
      </button>
    </div>
  );
}

export function PlatformLookup({ initialUrl }: { initialUrl?: string }) {
  const [value, setValue] = useState(initialUrl ?? "");
  const [result, setResult] = useState<PlatformLookupResponse>();
  const [failure, setFailure] = useState("");
  const [loading, setLoading] = useState(false);
  const [configured, setConfigured] = useState<{ discogs: boolean; soundcloud: boolean }>();
  const [source, setSource] = useState<Source>("discogs");
  const [kind, setKind] = useState("artist");
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<PlatformPreview[]>();
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);

  async function lookup(url: string) {
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setValue(url);
    setLoading(true);
    setResult(undefined);
    setFailure("");
    try {
      const next = await apiRequest<PlatformLookupResponse>(
        `/api/discover/platforms?${new URLSearchParams({ url })}`,
        "GET",
        undefined,
        controller.signal
      );
      if (!controller.signal.aborted) setResult(next);
    } catch (error) {
      if (!controller.signal.aborted) setFailure(describeError(error));
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  async function loadSources() {
    if (configured) return;
    const response = await apiRequest<{ configured: { discogs: boolean; soundcloud: boolean } }>(
      "/api/discover/platforms"
    ).catch(() => null);
    if (!response) return;
    setConfigured(response.configured);
    if (!response.configured.discogs && response.configured.soundcloud) setSource("soundcloud");
  }

  async function nativeSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSearching(true);
    setItems(undefined);
    setSearchError("");
    try {
      const params = new URLSearchParams({ source, kind, q: query });
      setItems(
        (await apiRequest<{ items: PlatformPreview[] }>(`/api/discover/platforms?${params}`)).items
      );
    } catch (error) {
      setSearchError(describeError(error));
    } finally {
      setSearching(false);
    }
  }

  const sourceLabel = source === "discogs" ? "Discogs" : "SoundCloud";
  return (
    <details
      className="panel space-y-4"
      open={initialUrl ? true : undefined}
      onToggle={(event) => {
        if (event.currentTarget.open) void loadSources();
      }}
    >
      <summary className="cursor-pointer font-semibold">Bandcamp, SoundCloud, and Discogs</summary>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void lookup(value.trim());
        }}
      >
        <label className="field min-w-48 flex-1">
          Platform page URL
          <input
            value={value}
            onChange={(event) => setValue(event.target.value)}
            maxLength={700}
            type="url"
            placeholder="Paste a public artist, release, or track link"
            required
          />
        </label>
        <button type="submit" className="button" disabled={loading}>
          {loading ? "Checking links…" : "Find catalog links"}
        </button>
      </form>
      {failure && (
        <p role="alert" className="text-red-300">
          {failure}
        </p>
      )}
      {result && (
        <div className="space-y-3" aria-live="polite">
          <div className="evidence">
            {result.preview ? (
              <>
                <PlatformAttribution result={result.preview} />
                <DiscogsExcavateButton destination={result.destination} />
              </>
            ) : (
              <a
                className="inline-action"
                href={result.destination.url}
                target="_blank"
                rel="noopener"
              >
                Open on {result.destination.platform}
              </a>
            )}
          </div>
          {result.previewError && <p className="muted text-sm">{result.previewError}</p>}
          {result.catalogError && <p className="text-amber-300">{result.catalogError}</p>}
          {!result.catalogError && !result.matches.length && (
            <p className="muted text-sm">
              MusicBrainz returned no supported relationships for this URL.
            </p>
          )}
          {result.matches.map((match) => (
            <article key={match.id} className="evidence space-y-2">
              <h3 className="text-base font-semibold">
                <bdi>{match.name}</bdi> <span className="muted text-sm">· {match.kind}</span>
              </h3>
              <p className="muted">
                {match.platformLinks?.map(({ relation }) => relation).join(" · ")} · recorded by
                MusicBrainz
              </p>
              <a className="inline-action" href={match.url} target="_blank" rel="noopener">
                Open MusicBrainz evidence
              </a>
              <ExcavateButton
                catalog={{ provider: "musicbrainz", kind: match.kind, id: match.id }}
              />
            </article>
          ))}
        </div>
      )}
      {configured && (configured.discogs || configured.soundcloud) && (
        <section
          className="space-y-3 border-t border-zinc-800 pt-4"
          aria-label="Search connected platforms"
        >
          <form className="flex flex-wrap items-end gap-2" onSubmit={nativeSearch}>
            <label className="field">
              Platform
              <select
                value={source}
                onChange={(event) => {
                  setSource(event.target.value as Source);
                  setKind("artist");
                  setItems(undefined);
                }}
              >
                {configured.discogs && <option value="discogs">Discogs</option>}
                {configured.soundcloud && <option value="soundcloud">SoundCloud</option>}
              </select>
            </label>
            <label className="field">
              Record type
              <select value={kind} onChange={(event) => setKind(event.target.value)}>
                <option value="artist">Artist</option>
                {source === "discogs" ? (
                  <>
                    <option value="release">Release</option>
                    <option value="label">Label</option>
                  </>
                ) : (
                  <>
                    <option value="track">Track</option>
                    <option value="release">Release/playlist</option>
                  </>
                )}
              </select>
            </label>
            <label className="field min-w-36 flex-1">
              Platform search
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                maxLength={120}
                required
              />
            </label>
            <button type="submit" className="button" disabled={searching}>
              {searching ? "Searching…" : `Search ${sourceLabel}`}
            </button>
          </form>
          {configured.discogs && (
            <p className="muted text-xs">
              This application uses Discogs’ API but is not affiliated with, sponsored or endorsed
              by Discogs. ‘Discogs’ is a trademark of Zink Media, LLC.
            </p>
          )}
          {searchError && (
            <p role="alert" className="text-red-300">
              {searchError}
            </p>
          )}
          {items?.length === 0 && <p className="muted text-sm">No records returned.</p>}
          {items?.map((item) => (
            <article
              key={item.destination.url}
              className="evidence flex flex-wrap items-center justify-between gap-2"
            >
              <PlatformAttribution result={item} />
              <DiscogsExcavateButton destination={item.destination} />
              <button type="button" className="button" onClick={() => lookup(item.destination.url)}>
                Find catalog links
              </button>
            </article>
          ))}
        </section>
      )}
    </details>
  );
}
