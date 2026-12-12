import type { DiscoveryItem, SourceResults } from "./discovery-sources";

import type { DiscoveryRecord } from "./discovery-record";

export type ArchiveTrail = {
  anchor: DiscoveryItem;
  term: string;
  by: "credit" | "tag";
};

const key = (value: string) => value.normalize("NFC").trim().replace(/\s+/gu, " ").toLowerCase();
const common = new Set([
  "music",
  "audio",
  "netlabel",
  "netlabels",
  "netaudio",
  "creative commons",
  "various",
  "various artists",
  "unknown",
  "unknown artist",
  "album",
  "mp3",
  "flac",
]);

export function artistTrail(
  items: readonly DiscoveryItem[],
  query: string
): ArchiveTrail | undefined {
  const name = key(query);
  if (name.length < 4 || name.length > 65 || common.has(name)) return;
  const anchor = items.find(
    (item) => item.source === "MusicBrainz" && item.kind === "artist" && key(item.name) === name
  );
  if (anchor) return { anchor, term: anchor.name.trim(), by: "credit" };
}

export function archiveTrail(
  items: readonly DiscoveryItem[],
  query: string
): ArchiveTrail | undefined {
  for (const anchor of items.slice(0, 4)) {
    if (anchor.source !== "Internet Archive") continue;
    const phrase = (value: string) => {
      const normalized = key(value);
      return (
        normalized.length >= 4 &&
        normalized.length <= 65 &&
        normalized !== key(query) &&
        !common.has(normalized) &&
        /\p{L}/u.test(normalized)
      );
    };
    const credit = anchor.credits.find(phrase);
    if (credit) return { anchor, term: credit.trim(), by: "credit" };
    const tag = anchor.tags.find(phrase);
    if (tag) return { anchor, term: tag.trim(), by: "tag" };
  }
}

export function discoveryFinds(
  sources: readonly SourceResults[],
  trail?: { pivot: ArchiveTrail; items: DiscoveryItem[] }
): DiscoveryRecord[] {
  const results = sources.flatMap(({ items }) => items);
  const seen = new Set(results.map(({ url }) => url));
  const finds: DiscoveryRecord[] = [];
  const add = (find: DiscoveryRecord) => {
    if (seen.has(find.url)) return;
    seen.add(find.url);
    finds.push({ ...find, evidence: { url: find.evidence.url, name: find.evidence.name } });
  };

  // The explicit label and artist credits are catalog facts, separate from tag matches.
  const musicBrainz = results.filter(
    ({ source, kind }) => source === "MusicBrainz" && (kind === "release" || kind === "track")
  );
  for (const kind of ["label", "artist"] as const) {
    const previousCount = finds.length;
    for (const item of musicBrainz) {
      for (const link of item.related) {
        if (link.kind !== kind || !/^[0-9a-f-]{36}$/u.test(link.id)) continue;
        add({
          url: `https://musicbrainz.org/${kind}/${link.id}`,
          name: link.name,
          basis: kind === "label" ? "Label credit" : "Artist credit",
          why: `MusicBrainz lists this ${kind} on “${item.name}”.`,
          evidence: item,
        });
        if (finds.length > previousCount) break;
      }
      if (finds.length > previousCount) break;
    }
  }

  if (trail) {
    const { anchor, term, by } = trail.pivot;
    for (const item of trail.items) {
      if (item.source !== "Internet Archive" || key(item.name) === key(anchor.name)) continue;
      const terms = by === "credit" ? item.credits : item.tags;
      if (!terms.some((value) => key(value) === key(term))) continue;
      add({
        url: item.url,
        name: item.name,
        basis:
          anchor.source === "MusicBrainz"
            ? "Possible artist match"
            : by === "credit"
              ? "Shared Archive credit"
              : "Shared Archive tag",
        why:
          anchor.source === "MusicBrainz"
            ? `Internet Archive credits “${term}” on this release. MusicBrainz lists an artist with the same name.`
            : by === "credit"
              ? `Internet Archive lists “${term}” on this release and on “${anchor.name}”.`
              : `Internet Archive tags both this release and “${anchor.name}” with “${term}”.`,
        evidence: anchor,
      });
      if (finds.length >= 3) break;
    }
  }
  return finds.slice(0, 3);
}
