import { toCaseFoldedKey } from "@crypt/core";
import { CatalogError, platformRelationship } from "@crypt/source-adapters";
import { z } from "zod";
import {
  configuredPlatformSearch,
  searchNativePlatform,
  type PlatformPreview,
} from "./platform-provider";

export const platformSearchInput = z.object({
  source: z.enum(["discogs", "soundcloud"]),
  kind: z.enum(["artist", "release", "track", "label"]),
  name: z.string(),
  credits: z.array(z.string()),
  year: z.string().optional(),
  catalogUrl: z.string().url(),
  relationships: z.array(platformRelationship),
});

export type PlatformSearchInput = z.infer<typeof platformSearchInput>;
export type PlatformMatch = PlatformPreview & {
  basis: "catalog-link" | "title-and-credit" | "title-and-uploader" | "name";
  creditMatch?: string;
  yearMatch?: string;
};

const nameKey = (value: string) =>
  toCaseFoldedKey(value.trim())
    .replace(/[’']/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

export function platformSearches(
  subject: Omit<PlatformSearchInput, "source">
): PlatformSearchInput[] {
  const configured = configuredPlatformSearch();
  const sources = ["discogs", "soundcloud"] as const;
  return sources.flatMap((source) => {
    if (
      !configured[source] ||
      (source === "discogs" && subject.kind === "track") ||
      (source === "soundcloud" && subject.kind === "label")
    )
      return [];
    return [{ ...subject, source }];
  });
}

export function matchPlatformSearch(input: PlatformSearchInput, hits: PlatformPreview[]) {
  const matches = new Map<string, PlatformMatch>();
  for (const hit of hits) {
    const { url } = hit.destination;
    if (matches.has(url)) continue;
    if (input.relationships.some((link) => link.url === url)) {
      matches.set(url, { ...hit, basis: "catalog-link" });
      continue;
    }

    if (!nameKey(input.name)) continue;
    if (input.kind === "artist" || input.kind === "label") {
      // Discogs adds a numeric disambiguator to names shared by several artists.
      const displayName =
        input.source === "discogs" ? hit.title.replace(/\s+\(\d+\)$/u, "") : hit.title;
      if (nameKey(displayName) === nameKey(input.name)) matches.set(url, { ...hit, basis: "name" });
      continue;
    }

    const year = hit.year?.match(/^[1-9]\d{3}$/u)?.[0];
    if (year && input.year && year !== input.year) continue;
    const split = hit.title.split(/\s+[-–—]\s+/u);
    const combinedCredit = input.source === "discogs" && split.length > 1 ? split[0] : undefined;
    const title = combinedCredit ? split.slice(1).join(" - ") : hit.title;
    const officialCredit = hit.credit ?? combinedCredit;
    const credit = officialCredit ?? hit.uploader;
    const creditMatch =
      credit &&
      input.credits.find(
        (entry) =>
          nameKey(entry) &&
          nameKey(entry) !== "various artists" &&
          nameKey(entry) === nameKey(credit)
      );
    if (creditMatch && nameKey(title) === nameKey(input.name))
      matches.set(url, {
        ...hit,
        basis: officialCredit ? "title-and-credit" : "title-and-uploader",
        creditMatch,
        yearMatch: year && year === input.year ? year : undefined,
      });
  }
  const priority = {
    "catalog-link": 0,
    "title-and-credit": 1,
    "title-and-uploader": 2,
    name: 3,
  } as const;
  return [...matches.values()].sort((a, b) => priority[a.basis] - priority[b.basis]).slice(0, 4);
}

const ttl = 60_000;
type Entry = { expires: number; result: Promise<PlatformMatch[]> };
const runtime = globalThis as typeof globalThis & {
  cryptLivePlatformSearches?: Map<string, Entry>;
};
const searches = (runtime.cryptLivePlatformSearches ??= new Map());

export function liveExcavationMatches(taskId: string, input: PlatformSearchInput) {
  const now = Date.now();
  const cached = searches.get(taskId);
  if (cached && cached.expires > now) return cached.result;
  for (const [id, entry] of searches) if (entry.expires <= now) searches.delete(id);
  const existing = searches.keys().next();
  if (searches.size >= 150 && !existing.done) searches.delete(existing.value);
  const credit = input.credits.find((entry) => nameKey(entry) !== "various artists");
  const query = [input.name, ...(credit ? [credit] : [])].join(" ").trim().slice(0, 120);
  const result = searchNativePlatform(input.source, input.kind, query)
    .then((hits) => matchPlatformSearch(input, hits))
    .catch((error: unknown) => {
      throw error instanceof CatalogError
        ? error
        : new CatalogError(502, "The platform search is temporarily unavailable.");
    });
  const entry = { expires: now + ttl, result };
  searches.set(taskId, entry);
  const timer = setTimeout(() => {
    if (searches.get(taskId) === entry) searches.delete(taskId);
  }, ttl);
  timer.unref();
  return result;
}
