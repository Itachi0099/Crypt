"use client";

import { useEffect, useState } from "react";
import type { PlatformMatch } from "@/lib/excavation-platforms";

type Search = {
  id: string;
  source: "discogs" | "soundcloud";
  state: string;
  name: string;
  catalogUrl: string;
  relationshipUrl?: string;
  error?: string;
  matches?: PlatformMatch[];
};

type PlatformResults = {
  active: boolean;
  configured: Record<Search["source"], boolean>;
  searches: Search[];
};

const names = { discogs: "Discogs", soundcloud: "SoundCloud" } as const;

export function ExcavationPlatformMatches({
  jobId,
  compact = false,
}: {
  jobId: string;
  compact?: boolean;
}) {
  const [results, setResults] = useState<PlatformResults>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const started = Date.now();
    let expiry: ReturnType<typeof setTimeout> | undefined;

    async function load() {
      try {
        const response = await fetch(`/api/investigations/${jobId}/platforms`, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Platform results are unavailable.");
        const next: PlatformResults = await response.json();
        if (controller.signal.aborted) return;
        setResults(next);
        clearTimeout(expiry);
        expiry = setTimeout(
          () =>
            setResults({
              ...next,
              searches: next.searches.map(({ matches, ...search }) => ({
                ...search,
                error: matches ? "Results expired. Refresh to search again." : search.error,
              })),
            }),
          60_000
        );
        setFailed(false);
        if (
          next.active &&
          Object.values(next.configured).some(Boolean) &&
          Date.now() - started < 165_000
        )
          timer = setTimeout(() => void load(), 4500);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }

    void load();
    return () => {
      controller.abort();
      clearTimeout(timer);
      clearTimeout(expiry);
    };
  }, [jobId, attempt]);

  return (
    <section
      className="space-y-2 border-t border-zinc-800 pt-3"
      aria-labelledby="direct-platform-results"
    >
      <h3 id="direct-platform-results" className={compact ? "sr-only" : "font-semibold"}>
        Direct platform search
      </h3>
      {!results && !failed && <p className="muted text-sm">Checking platform search status…</p>}
      {failed && <p className="muted text-sm">Platform results are temporarily unavailable.</p>}
      {results &&
        Object.entries(results.configured).map(([source, configured]) => {
          const provider = source as Search["source"];
          const name = names[provider];
          const searches = results.searches.filter((entry) => entry.source === source);
          if (!configured && provider === "soundcloud")
            return (
              <p key={source} className="muted text-sm">
                SoundCloud · Select a link under Cross-platform links for its public preview.
              </p>
            );
          if (!configured)
            return (
              <p key={source} className="muted text-sm">
                <a
                  className="inline-action"
                  href="https://www.discogs.com/settings/developers"
                  target="_blank"
                  rel="noopener"
                >
                  Set up Discogs credentials
                </a>
              </p>
            );
          if (!searches.length)
            return (
              <p key={source} className="muted text-sm">
                {name} ·{" "}
                {results.active
                  ? "Waiting for catalog targets."
                  : "No direct search was scheduled for this run."}
              </p>
            );
          return searches.map((search) => (
            <div key={search.id} className="space-y-2">
              <p className="text-sm font-medium">
                {name} · <bdi>{search.name}</bdi>
              </p>
              {search.error ? (
                <p className="text-sm text-amber-300">{search.error}</p>
              ) : !search.matches ? (
                <p className="muted text-sm">
                  {search.state === "skipped" ? "Search skipped." : "Search pending."}
                </p>
              ) : !search.matches.length ? (
                <p className="muted text-sm">No candidate met the match criteria.</p>
              ) : (
                search.matches.map((match) => (
                  <article className="evidence space-y-1 text-sm" key={match.destination.url}>
                    <p className="font-medium">
                      <bdi>{match.title}</bdi>
                    </p>
                    <p className="muted">
                      {match.basis === "catalog-link"
                        ? "The public URL matches a MusicBrainz relationship."
                        : match.basis === "title-and-credit"
                          ? `Possible match · title and artist credit agree: ${match.creditMatch}${match.yearMatch ? ` · year ${match.yearMatch}` : ""}.`
                          : match.basis === "title-and-uploader"
                            ? `Possible match · matching title and uploader name ${match.creditMatch}.`
                            : "Possible match · the names agree. This is weak identity evidence."}
                    </p>
                    {match.uploader && (
                      <p>
                        SoundCloud uploader <bdi>{match.uploader}</bdi>
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <a
                        className="inline-action"
                        href={match.destination.url}
                        target="_blank"
                        rel="noopener"
                      >
                        {source === "discogs" ? "Data provided by Discogs." : "Open on SoundCloud"}
                      </a>
                      <a
                        className="inline-action"
                        href={
                          match.basis === "catalog-link"
                            ? search.relationshipUrl
                            : search.catalogUrl
                        }
                        target="_blank"
                        rel="noopener"
                      >
                        Catalog evidence
                      </a>
                    </div>
                  </article>
                ))
              )}
            </div>
          ));
        })}
      {results?.configured.discogs && (
        <p className="muted text-xs">
          This application uses Discogs’ API but is not affiliated with, sponsored or endorsed by
          Discogs. ‘Discogs’ is a trademark of Zink Media, LLC.
        </p>
      )}
      {failed || results?.searches.length ? (
        <button
          type="button"
          className="inline-action text-sm"
          onClick={() => {
            setFailed(false);
            setAttempt((previous) => previous + 1);
          }}
        >
          Refresh platform matches
        </button>
      ) : null}
    </section>
  );
}
