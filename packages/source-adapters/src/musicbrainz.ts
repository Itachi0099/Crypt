import { z } from "zod";
import { catalogClient, CatalogError, publicUserAgent, quoteSearch } from "./live-http.js";
import type { CatalogLink, LiveKind, LiveResult } from "./live-types.js";
import { listeningLink } from "./listening-links.js";
import {
  classifyPlatformUrl,
  supportedPlatformRelationship,
  type PlatformRelationship,
} from "./platform-links.js";

const request = catalogClient("MusicBrainz", 1100, publicUserAgent);
type CatalogRequest = typeof request;
const endpoint = "https://musicbrainz.org";
const stringId = z.string().uuid();
const named = z.object({ id: stringId, name: z.string().min(1) });
const tags = z.array(z.object({ name: z.string() })).nullish();
const relations = z.array(z.unknown()).nullish();
const identity = named.extend({
  disambiguation: z.string().nullish(),
  country: z.string().nullish(),
  type: z.string().nullish(),
  tags,
  genres: tags,
  relations,
});
const credit = z.object({ name: z.string().optional(), artist: named });
const record = z.object({
  id: stringId,
  title: z.string().min(1),
  date: z.string().nullish(),
  "first-release-date": z.string().nullish(),
  tags,
  genres: tags,
  relations,
  "artist-credit": z.array(credit).nullish(),
  "label-info": z.array(z.object({ label: named.nullish() })).nullish(),
});
const results = z.object({
  artists: z.array(z.unknown()).optional(),
  releases: z.array(z.unknown()).optional(),
  labels: z.array(z.unknown()).optional(),
  recordings: z.array(z.unknown()).optional(),
});

const cacheHost = globalThis as typeof globalThis & {
  __cryptMusicBrainzRecords?: Map<string, { value: LiveResult; until: number }>;
};
const verified = (cacheHost.__cryptMusicBrainzRecords ??= new Map());

function remember(record: LiveResult) {
  verified.set(`${record.kind}:${record.id}`, { value: record, until: Date.now() + 300_000 });
  if (verified.size > 500) {
    const oldest = verified.keys().next().value;
    if (oldest) verified.delete(oldest);
  }
  return record;
}

async function readRecord(url: URL, retry: boolean, request: CatalogRequest): Promise<unknown> {
  try {
    return await request(url);
  } catch (error) {
    const delay =
      error instanceof CatalogError && error.status === 429 ? error.retryAfterMs : undefined;
    if (!retry || !delay || delay > 4000) throw error;
    await new Promise((resolve) => setTimeout(resolve, delay + 100));
    return request(url);
  }
}

const names = {
  artist: "artists",
  release: "releases",
  label: "labels",
  track: "recordings",
} as const;
const resource = (kind: LiveKind) => (kind === "track" ? "recording" : kind);
function urlFor(kind: LiveKind, id?: string) {
  const url = new URL(`/ws/2/${resource(kind)}${id ? `/${stringId.parse(id)}` : ""}`, endpoint);
  url.searchParams.set("fmt", "json");
  return url;
}

const outgoingRelation = z.object({
  type: z.string(),
  ended: z.boolean().nullish(),
  url: z.object({ resource: z.string() }),
});

function mapPlatformLinks(
  kind: LiveKind,
  entries?: unknown[] | null
): PlatformRelationship[] | undefined {
  if (!entries) return undefined;
  const links = entries.flatMap((entry) => {
    const row = outgoingRelation.safeParse(entry);
    if (!row.success || row.data.ended) return [];
    const link = supportedPlatformRelationship(kind, row.data.url.resource, row.data.type);
    return link ? [link] : [];
  });
  return [...new Map(links.map((link) => [`${link.url}:${link.relation}`, link])).values()].slice(
    0,
    20
  );
}

function mapListeningLinks(kind: LiveKind, entries?: unknown[] | null) {
  if (!entries) return undefined;
  const links = entries.flatMap((entry) => {
    const row = outgoingRelation.safeParse(entry);
    if (!row.success || row.data.ended) return [];
    const link = listeningLink(kind, row.data.url.resource, row.data.type);
    return link ? [link] : [];
  });
  return [...new Map(links.map((link) => [link.url, link])).values()].slice(0, 12);
}

function mapResult(kind: LiveKind, entry: unknown): LiveResult | undefined {
  if (kind === "release" || kind === "track") {
    const value = record.safeParse(entry);
    if (!value.success) return undefined;
    const data = value.data;
    const credits = (data["artist-credit"] ?? []).map(({ name, artist }) => name ?? artist.name);
    const related: CatalogLink[] = [
      ...(data["artist-credit"] ?? []).map(({ artist }) => ({
        ...artist,
        kind: "artist" as const,
      })),
      ...(data["label-info"] ?? []).flatMap(({ label }) =>
        label ? [{ ...label, kind: "label" as const }] : []
      ),
    ];
    return {
      id: data.id,
      name: data.title,
      kind,
      source: "MusicBrainz",
      url: `${endpoint}/${resource(kind)}/${data.id}`,
      credits,
      platformLinks: mapPlatformLinks(kind, data.relations),
      listeningLinks: mapListeningLinks(kind, data.relations),
      related: [...new Map(related.map((link) => [link.id, link])).values()],
      date: data.date ?? data["first-release-date"] ?? undefined,
      tags: [
        ...new Set([...(data.genres ?? []), ...(data.tags ?? [])].map(({ name }) => name)),
      ].slice(0, 8),
    };
  }
  const value = identity.safeParse(entry);
  if (!value.success) return undefined;
  const data = value.data;
  return {
    id: data.id,
    name: data.name,
    kind,
    source: "MusicBrainz",
    url: `${endpoint}/${kind}/${data.id}`,
    description: [data.type, data.disambiguation, data.country].filter(Boolean).join(" · "),
    tags: [
      ...new Set([...(data.genres ?? []), ...(data.tags ?? [])].map(({ name }) => name)),
    ].slice(0, 8),
    credits: [],
    platformLinks: mapPlatformLinks(kind, data.relations),
    listeningLinks: mapListeningLinks(kind, data.relations),
    related: [{ id: data.id, name: data.name, kind }],
  };
}

export async function searchMusicBrainz(
  input: {
    query: string;
    kind: LiveKind;
    retry?: boolean;
    related?: { id: string; kind: "artist" | "label" | "track"; name: string };
  },
  send: CatalogRequest = request
): Promise<LiveResult[]> {
  const kind = input.related ? "release" : input.kind;
  const url = urlFor(kind);
  url.searchParams.set("limit", "18");
  if (input.related) {
    url.searchParams.set(resource(input.related.kind), stringId.parse(input.related.id));
    url.searchParams.set("inc", "artist-credits+labels");
  } else {
    const term = quoteSearch(input.query);
    const expression =
      kind === "release" ? `release:${term} OR artist:${term}` : `${resource(kind)}:${term}`;
    url.searchParams.set("query", expression);
  }

  const parsed = results.safeParse(await readRecord(url, Boolean(input.retry), send));
  const entries = parsed.success ? parsed.data[names[kind]] : undefined;
  if (!entries) throw new CatalogError(502, "MusicBrainz returned an unexpected catalog response.");
  return entries.flatMap((entry) => {
    const mapped = mapResult(kind, entry);
    return mapped ? [remember(mapped)] : [];
  });
}

export async function lookupMusicBrainz(
  kind: LiveKind,
  id: string,
  send: CatalogRequest = request
): Promise<LiveResult> {
  const url = urlFor(kind, id);
  const includes =
    kind === "release"
      ? "artist-credits+labels+tags+url-rels"
      : kind === "track"
        ? "artist-credits+tags+url-rels"
        : "tags+url-rels";
  url.searchParams.set("inc", includes);
  try {
    const result = mapResult(kind, await readRecord(url, true, send));
    if (!result) throw new CatalogError(502, "MusicBrainz returned an unexpected catalog record.");
    return remember(result);
  } catch (error) {
    const cached = verified.get(`${kind}:${id}`);
    if (
      cached &&
      cached.until > Date.now() &&
      error instanceof CatalogError &&
      error.status !== 404
    )
      return cached.value;
    throw error;
  }
}

const incomingRelation = z.object({
  type: z.string(),
  ended: z.boolean().nullish(),
  artist: identity.nullish(),
  label: identity.nullish(),
  release: record.nullish(),
  recording: record.nullish(),
});
const incomingSource = z.object({
  resource: z.string(),
  relations: z.array(z.unknown()).optional(),
});
const incomingResponse = z.union([
  incomingSource,
  z.object({ urls: z.array(incomingSource) }),
  z.object({ "url-list": z.array(incomingSource) }),
]);

export async function lookupMusicBrainzPlatform(
  input: string,
  send: CatalogRequest = request
): Promise<LiveResult[]> {
  const target = classifyPlatformUrl(input);
  if (!target)
    throw new CatalogError(400, "Enter a public Bandcamp, SoundCloud, or Discogs page URL.");
  const cleanInput = new URL(input);
  cleanInput.search = "";
  cleanInput.hash = "";
  const variants = new Set([
    target.url,
    cleanInput.href,
    target.url.endsWith("/") ? target.url.slice(0, -1) : `${target.url}/`,
  ]);
  const url = new URL("/ws/2/url", endpoint);
  url.searchParams.set("fmt", "json");
  url.searchParams.set("inc", "artist-rels+release-rels+recording-rels+label-rels");
  for (const resourceUrl of variants) url.searchParams.append("resource", resourceUrl);
  let raw: unknown;
  try {
    raw = await readRecord(url, true, send);
  } catch (error) {
    if (error instanceof CatalogError && error.status === 404) return [];
    throw error;
  }
  const parsed = incomingResponse.safeParse(raw);
  if (!parsed.success)
    throw new CatalogError(502, "MusicBrainz returned an unexpected platform lookup response.");
  const data = parsed.data;
  const rows = "urls" in data ? data.urls : "url-list" in data ? data["url-list"] : [data];
  const matches = new Map<string, LiveResult>();
  for (const row of rows) {
    if (classifyPlatformUrl(row.resource)?.url !== target.url) continue;
    for (const item of row.relations ?? []) {
      const candidate = incomingRelation.safeParse(item);
      if (!candidate.success || candidate.data.ended) continue;
      const data = candidate.data;
      for (const [kind, entity] of [
        ["artist", data.artist],
        ["label", data.label],
        ["release", data.release],
        ["track", data.recording],
      ] as const) {
        if (!entity) continue;
        const link = supportedPlatformRelationship(kind, row.resource, data.type);
        const result = link && mapResult(kind, entity);
        if (!result || !link) continue;
        const id = `${kind}:${result.id}`;
        const cached = verified.get(id);
        const known =
          matches.get(id) ?? (cached && cached.until > Date.now() ? cached.value : result);
        const platformLinks = [
          ...new Map(
            [...(known.platformLinks ?? []), link].map((entry) => [
              `${entry.url}:${entry.relation}`,
              entry,
            ])
          ).values(),
        ];
        matches.set(id, remember({ ...known, platformLinks }));
      }
    }
  }
  return [...matches.values()].slice(0, 12);
}
