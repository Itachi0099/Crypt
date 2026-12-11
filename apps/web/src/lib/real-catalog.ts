import { lookupMusicBrainz } from "@/lib/musicbrainz";
import { canonicalSha256, toCaseFoldedKey } from "@crypt/core";
import {
  archiveIdentifier,
  classifyPlatformUrl,
  archiveTracks,
  CatalogError,
  lookupArchiveRelease,
  matchesPlatformEntity,
  quoteSearch,
  type ArchiveTrack,
  type LiveResult,
} from "@crypt/source-adapters";
import { z } from "zod";
import { configuredPlatformSearch, fetchPlatformPreview } from "./platform-provider";

export const catalogRef = z.discriminatedUnion("provider", [
  z.object({
    provider: z.literal("musicbrainz"),
    kind: z.enum(["artist", "track", "release", "label"]),
    id: z.string().uuid(),
  }),
  z.object({
    provider: z.literal("archive"),
    item: archiveIdentifier,
    file: z.string().min(1).max(255).optional(),
  }),
  z.object({
    provider: z.literal("platform"),
    kind: z.enum(["artist", "track", "release", "label"]),
    url: z.string().url(),
  }),
  z.object({ provider: z.literal("archive-credit"), name: z.string().trim().min(1).max(120) }),
]);

export type CatalogRef = z.infer<typeof catalogRef>;

export const catalogNode = z.object({
  id: z.string(),
  ref: catalogRef,
  kind: z.enum(["Artist", "Track", "Release", "Label"]),
  name: z.string(),
  sourceName: z.string(),
  sourceUrl: z.string().url(),
  tags: z.array(z.string()),
});

export type RealNode = z.infer<typeof catalogNode>;

const nodeTypes = { artist: "Artist", track: "Track", release: "Release", label: "Label" } as const;

export function realNode(ref: CatalogRef, name: string, tags: readonly string[] = []): RealNode {
  const type =
    ref.provider === "musicbrainz" || ref.provider === "platform"
      ? ref.kind
      : ref.provider === "archive-credit"
        ? "artist"
        : ref.file
          ? "track"
          : "release";
  const key = ref.provider === "archive-credit" ? { ...ref, name: toCaseFoldedKey(ref.name) } : ref;
  const referenceId =
    ref.provider === "musicbrainz" ? ref.id : ref.provider === "archive" ? ref.item : undefined;
  const platform = ref.provider === "platform" ? classifyPlatformUrl(ref.url) : undefined;
  if (ref.provider === "platform" && !platform)
    throw new CatalogError(400, "Invalid music platform page.");
  const sourceUrl =
    ref.provider === "musicbrainz"
      ? `https://musicbrainz.org/${type === "track" ? "recording" : type}/${referenceId}`
      : ref.provider === "archive"
        ? `https://archive.org/details/${referenceId}`
        : ref.provider === "archive-credit"
          ? `https://archive.org/search?${new URLSearchParams({ query: `collection:netlabels AND creator:${quoteSearch(ref.name)}` })}`
          : platform!.url;
  return {
    id: `catalog-${canonicalSha256(key)}`,
    ref,
    kind: nodeTypes[type],
    name,
    sourceName:
      platform?.platform ?? (ref.provider === "musicbrainz" ? "MusicBrainz" : "Internet Archive"),
    sourceUrl,
    tags: [...tags],
  };
}

export function fromCatalog(entry: LiveResult) {
  const ref: CatalogRef =
    entry.source === "MusicBrainz"
      ? { provider: "musicbrainz", kind: entry.kind, id: entry.id }
      : { provider: "archive", item: entry.id };
  return realNode(ref, entry.name, entry.tags);
}

export interface ResolvedCatalogSeed {
  node: RealNode;
  item?: LiveResult;
  reference?: ArchiveTrack;
}

export async function resolveCatalogSeed(ref: CatalogRef): Promise<ResolvedCatalogSeed> {
  if (ref.provider === "musicbrainz") {
    const item = await lookupMusicBrainz(ref.kind, ref.id);
    return { node: fromCatalog(item), item };
  }
  if (ref.provider === "platform") {
    const destination = classifyPlatformUrl(ref.url);
    if (destination?.platform !== "Discogs" || !matchesPlatformEntity(ref.kind, destination))
      throw new CatalogError(400, "Choose an artist, label, or release page on Discogs.");
    if (!configuredPlatformSearch().discogs)
      throw new CatalogError(401, "Set up Discogs credentials before excavating its catalog.");
    const preview = await fetchPlatformPreview(destination);
    if (!preview) throw new CatalogError(404, "Discogs did not return this catalog page.");
    return { node: realNode({ ...ref, url: destination.url }, preview.title) };
  }
  if (ref.provider === "archive-credit") return { node: realNode(ref, ref.name) };

  const item = await lookupArchiveRelease(ref.item);
  if (!ref.file) {
    const tracks = await archiveTracks(ref.item);
    return { node: fromCatalog(item), item, reference: tracks[0] };
  }
  const reference = (await archiveTracks(ref.item)).find((track) => track.file === ref.file);
  if (!reference)
    throw new CatalogError(404, "The selected recording is unavailable for excavation.");
  return { node: realNode(ref, reference.title, item.tags), item, reference };
}
