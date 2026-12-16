"use client";

import { ArrowUpRight, Bookmark, Play, Route } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { apiRequest, describeError } from "@/lib/client-api";
import { archiveEmbedUrl, type DiscoveryRecord } from "@/lib/discovery-record";
import { canListenToDiscovery, DiscoveryListening } from "./DiscoveryListening";

const findKey = ({ url, evidence, basis }: DiscoveryRecord) =>
  JSON.stringify([url, evidence.url, basis]);

export function DiscoveryFinds({ finds }: { finds: DiscoveryRecord[] }) {
  const [player, setPlayer] = useState<string>();
  const [saving, setSaving] = useState<string>();
  const savingRef = useRef(false);
  const [saved, setSaved] = useState<Record<string, string>>({});
  const [error, setError] = useState<{ key: string; message: string }>();
  const selected = finds.find((find) => findKey(find) === player);

  async function save(find: DiscoveryRecord) {
    if (savingRef.current) return;
    const key = findKey(find);
    savingRef.current = true;
    setSaving(key);
    setError(undefined);
    try {
      const { collectionId } = await apiRequest<{ collectionId: string }>("/api/vault", "POST", {
        action: "save-discovery",
        find,
      });
      setSaved((previous) => ({ ...previous, [key]: collectionId }));
    } catch (error) {
      setError({ key, message: describeError(error) });
    } finally {
      savingRef.current = false;
      setSaving(undefined);
    }
  }

  if (!finds.length) return null;

  return (
    <section className="discovery-finds" aria-labelledby="discovery-finds-title">
      <h2 className="section-title" id="discovery-finds-title">
        <Route size={19} aria-hidden="true" /> Found while you searched
      </h2>
      <ul className="discovery-find-list">
        {finds.map((find) => {
          const { url, name, why, basis, evidence } = find;
          const key = findKey(find);
          return (
            <li key={key} className="discovery-find">
              <p className="discovery-find-basis">{basis}</p>
              <h3>
                <bdi>{name}</bdi>
              </h3>
              <p className="muted discovery-find-why" dir="auto">
                {why}
              </p>
              <div className="space-y-2">
                <div className="highlight-actions">
                  {canListenToDiscovery(find) && (
                    <button
                      className="highlight-play"
                      type="button"
                      aria-expanded={player === key}
                      onClick={() => setPlayer(player === key ? undefined : key)}
                    >
                      {player !== key && <Play size={14} aria-hidden="true" />}
                      {player === key
                        ? "Close listening options"
                        : archiveEmbedUrl(url)
                          ? "Listen"
                          : "Check listening links"}
                    </button>
                  )}
                  <button
                    className="highlight-play"
                    type="button"
                    onClick={() => void save(find)}
                    disabled={Boolean(saving) || Boolean(saved[key])}
                  >
                    <Bookmark size={14} aria-hidden="true" />
                    {saved[key] ? "Saved to vault" : saving === key ? "Saving…" : "Save to vault"}
                  </button>
                </div>
                {error?.key === key && (
                  <p role="alert" className="text-sm text-amber-300">
                    {error.message}
                  </p>
                )}
                <div className="discovery-find-links">
                  <a className="inline-action" href={url} target="_blank" rel="noopener">
                    Open find <ArrowUpRight size={14} aria-hidden="true" />
                  </a>
                  <a
                    className="inline-action"
                    href={evidence.url}
                    target="_blank"
                    rel="noopener"
                    aria-label={`View evidence for ${name} on the record ${evidence.name}`}
                  >
                    View evidence <ArrowUpRight size={14} aria-hidden="true" />
                  </a>
                  {saved[key] && (
                    <Link className="inline-action" href={`/vault#${saved[key]}`}>
                      Open vault
                    </Link>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {selected && (
        <div className="discovery-find-player space-y-2" key={player}>
          <h3 className="font-semibold">
            <bdi>{selected.name}</bdi>
          </h3>
          <DiscoveryListening find={selected} />
        </div>
      )}
    </section>
  );
}
