"use client";

import type { DemoEntity } from "@crypt/source-adapters";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { apiRequest, describeError } from "@/lib/client-api";

export function EntitySearch() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<{ entity: DemoEntity; confusable: boolean }[]>([]);
  const [searched, setSearched] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const term = query.trim();
    if (!term || busy) return;
    setBusy(true);
    setError("");
    try {
      setResults(await apiRequest(`/api/search?q=${encodeURIComponent(term)}`));
      setSearched(term);
    } catch (error) {
      setError(describeError(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <form className="flex flex-wrap items-end gap-2" onSubmit={search}>
        <label className="field min-w-48 flex-1">
          Artist, alias, release, or label
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Try ⣾⣽⣻⢿ or Silt Index"
            maxLength={200}
            required
          />
        </label>
        <button className="button button-primary" disabled={busy}>
          {busy ? "Searching…" : "Search catalog"}
        </button>
      </form>
      {error && (
        <p role="alert" className="text-red-300">
          {error}
        </p>
      )}
      {searched && (
        <div aria-live="polite" className="space-y-2">
          <p className="muted text-sm">
            {results.length
              ? `${results.length} ${results.length === 1 ? "match" : "matches"} for ${searched}`
              : `No demo matches for ${searched}`}
          </p>
          {results.map(({ entity, confusable }) => (
            <Link key={entity.id} className="result-row" href={`/investigate?seed=${entity.id}`}>
              <div>
                <bdi className="font-semibold">{entity.name}</bdi>
                <p className="muted text-sm">{entity.description}</p>
              </div>
              <span className="tag">
                {confusable ? "Lookalike · distinct record" : entity.type}
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
