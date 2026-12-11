import { toCaseFoldedKey } from "@crypt/core";
import { CatalogError, classifyPlatformUrl, type LiveResult } from "@crypt/source-adapters";
import { realNode, type RealNode } from "./real-catalog";
import {
  configuredPlatformSearch,
  discogsArtistNames,
  discogsMasterEdition,
  listDiscogsReleases,
  lookupDiscogsEdition,
} from "./platform-provider";
import type { RealClaim } from "./real-research";

type Kind = "artist" | "label" | "release";
type Listing = Awaited<ReturnType<typeof listDiscogsReleases>>["releases"][number];
const key = (text: string) =>
  toCaseFoldedKey(
    text
      .replace(/\s*\(\d+\)\s*$/u, "")
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim()
  );
const excludedFormats =
  /\b(?:comp|compilation|promo|unofficial|bootleg|reissue|repress|remastered)\b/i;
const singleFormats = /(?:\bEP\b|\bSingle\b|\b(?:7|10|12)")/i;
const artistCredit = (text?: string) => key(text ?? "");
const discogsNode = (kind: Kind, id: number, name: string) =>
  realNode({ provider: "platform", kind, url: `https://www.discogs.com/${kind}/${id}` }, name);

export function discogsTarget(record: LiveResult, root: RealNode) {
  if (!configuredPlatformSearch().discogs || record.kind === "track") return undefined;
  const link = record.platformLinks?.find(({ platform }) => platform === "Discogs");
  return link
    ? realNode({ provider: "platform", kind: record.kind, url: link.url }, root.name)
    : undefined;
}

export function rankedDiscogsReleases(
  rows: Listing[],
  options: {
    size?: number;
    skipTitles?: Set<string>;
    skipArtists?: Set<string>;
    preserveOrder?: boolean;
  } = {}
) {
  const size = options.size;
  const smallCatalog = size !== undefined && size > 0 && size <= 100;
  const ranked = rows.flatMap((row) => {
    const title = key(row.title);
    const artist = artistCredit(row.artist);
    if (
      !title ||
      options.skipTitles?.has(title) ||
      (artist && options.skipArtists?.has(artist)) ||
      /^(?:various|various artists)$/.test(artist) ||
      excludedFormats.test(row.format ?? "")
    )
      return [];
    const epOrSingle = singleFormats.test(row.format ?? "");
    return [{ row, score: 66 + (smallCatalog ? 13 : 0) + (epOrSingle ? 7 : 0) }];
  });
  if (!options.preserveOrder) ranked.sort((a, b) => b.score - a.score || a.row.id - b.row.id);
  const ids = new Set<number>();
  const editions = new Set<string>();
  return ranked.filter(({ row }) => {
    const edition = `${artistCredit(row.artist)}:${key(row.title)}`;
    if (ids.has(row.id) || editions.has(edition)) return false;
    ids.add(row.id);
    editions.add(edition);
    return true;
  });
}

function relation(
  from: RealNode,
  to: RealNode,
  kind: string,
  url: string,
  quote: string,
  score = 70
): RealClaim {
  return {
    from,
    to,
    kind,
    basis: kind === "DISCOGS_LABEL_RELEASE" ? "discogs" : "catalog",
    status: "verified",
    confidence: 96,
    score,
    source: { name: "Data provided by Discogs.", type: "direct", url, quote },
  };
}

function catalogClaims(
  label: RealNode,
  entries: ReturnType<typeof rankedDiscogsReleases>,
  anchor?: RealNode
) {
  return entries.slice(0, 5).map(({ row, score }) => {
    const release = discogsNode("release", row.id, row.title);
    const fromCatalog = relation(
      label,
      release,
      "DISCOGS_LABEL_RELEASE",
      `${label.sourceUrl}#releases`,
      `Discogs listed “${row.title}” in the release catalog for “${label.name}”${row.artist ? ` with the artist credit “${row.artist}”` : ""}.`,
      score
    );
    fromCatalog.referenceSource = {
      name: "Data provided by Discogs.",
      type: "indexed",
      url: anchor?.sourceUrl ?? release.sourceUrl,
      quote: anchor
        ? `The excavation reached this label through the Discogs release “${anchor.name}”.`
        : "The source page identifies the specific edition recorded by Crypt.",
    };
    return fromCatalog;
  });
}

export async function digDiscogs(target: RealNode, signal: AbortSignal): Promise<RealClaim[]> {
  const destination = classifyPlatformUrl(target.sourceUrl);
  if (destination?.platform !== "Discogs") return [];
  const id = Number(new URL(destination.url).pathname.split("/").at(-1));
  const claims: RealClaim[] = [];
  if (destination.pageKind === "label") {
    const catalog = await listDiscogsReleases("label", id);
    return catalogClaims(target, rankedDiscogsReleases(catalog.releases, { size: catalog.size }));
  }

  const anchors: RealNode[] = [];
  const seedArtists = new Set<string>();
  const seedTitles = new Set([key(target.name)]);
  if (destination.pageKind === "profile") {
    const catalog = await listDiscogsReleases("artist", id);
    const entries = rankedDiscogsReleases(catalog.releases, {
      skipTitles: seedTitles,
      preserveOrder: true,
    }).slice(0, 6);
    for (const { row } of entries) {
      const release = discogsNode("release", row.id, row.title);
      seedTitles.add(key(row.title));
      claims.push(
        relation(
          target,
          release,
          "DISCOGS_ARTIST_RELEASE",
          `${target.sourceUrl}#releases`,
          `Discogs listed “${release.name}” under the main releases credited to “${target.name}”.`
        )
      );
      if (anchors.length < 2) anchors.push(release);
    }
    seedArtists.add(artistCredit(target.name));
    signal.throwIfAborted();
    try {
      for (const alias of await discogsArtistNames(id)) seedArtists.add(artistCredit(alias));
    } catch (error) {
      if (!(error instanceof CatalogError)) throw error;
      if (error.status === 429) return claims;
    }
  } else if (destination.pageKind === "master") {
    const editionId = await discogsMasterEdition(id);
    const edition = discogsNode("release", editionId, target.name);
    claims.push(
      relation(
        target,
        edition,
        "DISCOGS_MAIN_EDITION",
        target.sourceUrl,
        "Discogs identifies this edition as the main release for the master."
      )
    );
    anchors.push(edition);
  } else if (destination.pageKind === "release") {
    anchors.push(target);
  }

  const linkedLabels = new Map<number, { label: RealNode; anchor: RealNode }>();
  let partialError: unknown;
  for (const anchor of anchors) {
    signal.throwIfAborted();
    const editionId = Number(new URL(anchor.sourceUrl).pathname.split("/").at(-1));
    try {
      const edition = await lookupDiscogsEdition(editionId);
      seedTitles.add(key(edition.title));
      for (const artist of edition.artists) seedArtists.add(artistCredit(artist.name));
      for (const item of edition.labels.slice(0, 2)) {
        const label = discogsNode("label", item.id, item.name);
        claims.push(
          relation(
            anchor,
            label,
            "DISCOGS_RELEASE_LABEL",
            anchor.sourceUrl,
            `Discogs listed “${label.name}” as a label on “${edition.title}”.`
          )
        );
        if (!linkedLabels.has(item.id)) linkedLabels.set(item.id, { label, anchor });
      }
    } catch (error) {
      if (!(error instanceof CatalogError)) throw error;
      partialError = error;
      if (error.status === 429) break;
    }
  }
  for (const [labelId, { label, anchor }] of [...linkedLabels].slice(0, 2)) {
    signal.throwIfAborted();
    try {
      const catalog = await listDiscogsReleases("label", labelId);
      const candidates = rankedDiscogsReleases(catalog.releases, {
        size: catalog.size,
        skipTitles: seedTitles,
        skipArtists: seedArtists,
      });
      claims.push(...catalogClaims(label, candidates, anchor));
    } catch (error) {
      if (!(error instanceof CatalogError)) throw error;
      partialError = error;
      if (error.status === 429) break;
    }
  }
  if (!claims.length && partialError) throw partialError;
  return claims;
}
