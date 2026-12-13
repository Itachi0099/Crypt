import type { LiveKind, LiveResult } from "@crypt/source-adapters";

export const sourceNames = {
  musicbrainz: "MusicBrainz",
  archive: "Internet Archive",
  audius: "Audius",
  discogs: "Discogs",
} as const;

export type CatalogSource = keyof typeof sourceNames;
export type SearchKind = LiveKind | "archive" | "genre";
type CatalogName = (typeof sourceNames)[CatalogSource];
export type DiscoveryItem = Omit<LiveResult, "source"> & { source: CatalogName };
export type SourceResults = { source: CatalogName; items: DiscoveryItem[]; error?: string };

export function discoverySources(kind: SearchKind, by?: string, discogs = true): CatalogSource[] {
  if (kind === "archive" || kind === "genre" || by === "archive-credit") return ["archive"];
  if (by) return ["musicbrainz"];
  switch (kind) {
    case "release":
      return discogs
        ? ["musicbrainz", "archive", "audius", "discogs"]
        : ["musicbrainz", "archive", "audius"];
    case "track":
      return ["musicbrainz", "audius"];
    case "artist":
      return discogs ? ["musicbrainz", "audius", "discogs"] : ["musicbrainz", "audius"];
    case "label":
      return discogs ? ["musicbrainz", "discogs"] : ["musicbrainz"];
  }
}
