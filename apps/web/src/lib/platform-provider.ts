import {
  CatalogError,
  classifyPlatformUrl,
  publicUserAgent,
  matchesPlatformEntity,
  type PlatformDestination,
} from "@crypt/source-adapters";
import { z } from "zod";

export interface PlatformPreview {
  destination: PlatformDestination;
  title: string;
  credit?: string;
  uploader?: string;
  year?: string;
}

const discogsBase = "https://api.discogs.com";
const soundCloudBase = "https://api.soundcloud.com";

export function configuredPlatformSearch() {
  return {
    discogs: Boolean(discogsAuthorization()),
    soundcloud: Boolean(
      process.env.CRYPT_SOUNDCLOUD_CLIENT_ID?.trim() &&
      process.env.CRYPT_SOUNDCLOUD_CLIENT_SECRET?.trim()
    ),
  };
}

const queues = new Map<string, { active: number; nextAt: number; retryAt: number }>();
async function publicJson(provider: string, url: URL, init?: RequestInit): Promise<unknown> {
  const state = queues.get(provider) ?? { active: 0, nextAt: 0, retryAt: 0 };
  queues.set(provider, state);
  const now = Date.now();
  if (state.active >= 3 || state.retryAt > now)
    throw new CatalogError(429, `${provider} is busy. Try again shortly.`);
  const wait = Math.max(0, state.nextAt - now);
  state.nextAt = now + wait + (provider === "Discogs" ? 1100 : 400);
  state.active++;
  try {
    if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
    if (state.retryAt > Date.now())
      throw new CatalogError(429, `${provider} is busy. Try again shortly.`);
    const response = await fetch(url, {
      ...init,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(8500),
      headers: { Accept: "application/json", "User-Agent": publicUserAgent(), ...init?.headers },
    });
    if (response.status === 401)
      throw new CatalogError(401, `${provider} credentials need attention.`);
    if (response.status === 403)
      throw new CatalogError(403, `${provider} did not allow that request.`);
    if (response.status === 404)
      throw new CatalogError(404, `${provider} could not find that public page.`);
    if (response.status === 429) {
      const retry = Number(response.headers.get("retry-after"));
      state.retryAt = Date.now() + (retry > 0 ? Math.min(retry * 1000, 60_000) : 15_000);
      throw new CatalogError(429, `${provider} is rate limiting requests.`);
    }
    if (!response.ok) throw new CatalogError(502, `${provider} is temporarily unavailable.`);
    return await response.json();
  } catch (error) {
    if (error instanceof CatalogError) throw error;
    throw new CatalogError(502, `${provider} is temporarily unavailable.`);
  } finally {
    state.active--;
  }
}

const publicSoundCloud = z.object({
  title: z.string().min(1).max(600),
  author_name: z.string().max(250).nullish(),
});
const discogsRecord = z.object({
  title: z.string().max(600).optional(),
  name: z.string().max(600).optional(),
  year: z.union([z.string(), z.number()]).nullish(),
  artists: z.array(z.object({ name: z.string() })).nullish(),
});
const discogsSearch = z.object({ results: z.array(z.unknown()) });
const discogsHit = z.object({
  title: z.string().min(1).max(600),
  uri: z.string(),
  year: z.union([z.string(), z.number()]).nullish(),
});
const soundCloudHit = z.object({
  permalink_url: z.string(),
  title: z.string().max(600).optional(),
  username: z.string().max(600).optional(),
  user: z.object({ username: z.string() }).nullish(),
  publisher_metadata: z.object({ artist: z.string().nullish() }).nullish(),
});
const soundCloudSearch = z.union([
  z.array(z.unknown()),
  z.object({ collection: z.array(z.unknown()) }),
]);
const accessToken = z.object({
  access_token: z.string().min(1),
  expires_in: z.coerce.number().positive(),
  refresh_token: z.string().optional(),
});

function discogsAuthorization() {
  const token = process.env.CRYPT_DISCOGS_TOKEN?.trim();
  if (token) return `Discogs token=${token}`;
  const key = process.env.CRYPT_DISCOGS_CONSUMER_KEY?.trim();
  const secret = process.env.CRYPT_DISCOGS_CONSUMER_SECRET?.trim();
  if (key && secret) return `Discogs key=${key}, secret=${secret}`;
}

function discogsHeaders() {
  const authorization = discogsAuthorization();
  if (!authorization)
    throw new CatalogError(401, "Configure a Discogs token or an app key and secret.");
  return { Authorization: authorization };
}

let cachedToken: { value: string; until: number; refresh?: string } | undefined;
let tokenRequest: Promise<string> | undefined;

async function soundCloudToken() {
  if (cachedToken && cachedToken.until > Date.now()) return cachedToken.value;
  if (tokenRequest) return tokenRequest;
  const id = process.env.CRYPT_SOUNDCLOUD_CLIENT_ID?.trim();
  const secret = process.env.CRYPT_SOUNDCLOUD_CLIENT_SECRET?.trim();
  if (!id || !secret)
    throw new CatalogError(401, "Direct SoundCloud search requires configured app credentials.");

  tokenRequest = (async () => {
    const basic = Buffer.from(`${id}:${secret}`).toString("base64");
    const form = cachedToken?.refresh
      ? new URLSearchParams({ grant_type: "refresh_token", refresh_token: cachedToken.refresh })
      : new URLSearchParams({ grant_type: "client_credentials" });
    const response = await publicJson(
      "SoundCloud",
      new URL("https://secure.soundcloud.com/oauth/token"),
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${basic}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: form,
      }
    );
    const data = accessToken.safeParse(response);
    if (!data.success)
      throw new CatalogError(502, "SoundCloud returned an unrecognized app token.");
    const { access_token, expires_in, refresh_token } = data.data;
    cachedToken = {
      value: access_token,
      until: Date.now() + Math.max(1000, expires_in * 1000 - 15_000),
      refresh: refresh_token,
    };
    return access_token;
  })();
  try {
    return await tokenRequest;
  } finally {
    tokenRequest = undefined;
  }
}

export async function fetchPlatformPreview(
  destination: PlatformDestination
): Promise<PlatformPreview | null> {
  if (destination.platform === "SoundCloud") {
    const url = new URL("https://soundcloud.com/oembed");
    url.search = new URLSearchParams({ format: "json", url: destination.url }).toString();
    const parsed = publicSoundCloud.safeParse(await publicJson("SoundCloud", url));
    if (!parsed.success) throw new CatalogError(502, "SoundCloud did not return a public preview.");
    return { destination, title: parsed.data.title, credit: parsed.data.author_name ?? undefined };
  }
  if (destination.platform === "Discogs" && configuredPlatformSearch().discogs) {
    const [kind, id] = new URL(destination.url).pathname.slice(1).split("/");
    const collection = kind === "master" ? "masters" : `${kind}s`;
    const url = new URL(`/${collection}/${id}`, discogsBase);
    const parsed = discogsRecord.safeParse(
      await publicJson("Discogs", url, { headers: discogsHeaders() })
    );
    const title = parsed.success ? (parsed.data.title ?? parsed.data.name) : undefined;
    if (!parsed.success || !title)
      throw new CatalogError(502, "Discogs did not return a public catalog record.");
    return {
      destination,
      title,
      credit: parsed.data.artists
        ?.slice(0, 6)
        .map(({ name }) => name)
        .join(", "),
      year: parsed.data.year ? String(parsed.data.year) : undefined,
    };
  }
  return null;
}

export async function searchNativePlatform(
  source: "discogs" | "soundcloud",
  kind: "artist" | "release" | "track" | "label",
  query: string
): Promise<PlatformPreview[]> {
  if (source === "discogs") {
    if (kind === "track")
      throw new CatalogError(400, "Choose an artist, label, or release for Discogs.");
    const url = new URL("/database/search", discogsBase);
    url.search = new URLSearchParams({ q: query, type: kind, per_page: "12" }).toString();
    const parsed = discogsSearch.safeParse(
      await publicJson("Discogs", url, { headers: discogsHeaders() })
    );
    if (!parsed.success)
      throw new CatalogError(502, "Discogs did not return a catalog result list.");
    return parsed.data.results.flatMap((item) => {
      const row = discogsHit.safeParse(item);
      if (!row.success) return [];
      const destination = classifyPlatformUrl(
        row.data.uri.startsWith("/") ? `https://www.discogs.com${row.data.uri}` : row.data.uri
      );
      return destination?.platform === "Discogs" && matchesPlatformEntity(kind, destination)
        ? [
            {
              destination,
              title: row.data.title,
              year: row.data.year ? String(row.data.year) : undefined,
            },
          ]
        : [];
    });
  }
  if (kind === "label")
    throw new CatalogError(400, "Choose an artist, track, or release for SoundCloud.");
  const path = { artist: "/users", track: "/tracks", release: "/playlists" }[kind];
  const url = new URL(path, soundCloudBase);
  url.search = new URLSearchParams({
    q: query,
    limit: "12",
    linked_partitioning: "true",
  }).toString();
  const token = await soundCloudToken();
  const parsed = soundCloudSearch.safeParse(
    await publicJson("SoundCloud", url, { headers: { Authorization: `OAuth ${token}` } })
  );
  if (!parsed.success)
    throw new CatalogError(502, "SoundCloud did not return a catalog result list.");
  return (Array.isArray(parsed.data) ? parsed.data : parsed.data.collection).flatMap((item) => {
    const row = soundCloudHit.safeParse(item);
    if (!row.success) return [];
    const title = row.data.title ?? row.data.username;
    const destination = classifyPlatformUrl(row.data.permalink_url);
    return destination?.platform === "SoundCloud" &&
      matchesPlatformEntity(kind, destination) &&
      title
      ? [
          {
            destination,
            title,
            credit: row.data.publisher_metadata?.artist ?? undefined,
            uploader: row.data.user?.username,
          },
        ]
      : [];
  });
}

const discogsId = z.number().int().positive().max(999_999_999_999);
const discogsText = z.string().trim().min(1).max(600);
const discogsNamed = z.object({ id: discogsId, name: discogsText });
const discogsEdition = z.object({
  title: discogsText,
  year: z.number().int().nonnegative().optional(),
  labels: z.array(discogsNamed).default([]),
  artists: z.array(discogsNamed).default([]),
});
const discogsListing = z.object({
  id: discogsId,
  title: discogsText,
  artist: z.string().max(600).optional(),
  format: z.string().max(600).optional(),
  role: z.string().optional(),
  type: z.enum(["release", "master"]).optional(),
  main_release: discogsId.nullish(),
});
const discogsCatalogPage = z.object({
  releases: z.array(z.unknown()),
  pagination: z.object({ items: z.number().int().nonnegative() }).optional(),
});

async function discogsCatalog(path: string) {
  return publicJson("Discogs", new URL(path, discogsBase), { headers: discogsHeaders() });
}

export async function listDiscogsReleases(kind: "artist" | "label", id: number) {
  const parsed = discogsCatalogPage.safeParse(
    await discogsCatalog(
      `/${kind}s/${discogsId.parse(id)}/releases?per_page=40${kind === "artist" ? "&sort=year&sort_order=asc" : ""}`
    )
  );
  if (!parsed.success)
    throw new CatalogError(502, "Discogs returned an unrecognized release catalog.");
  return {
    size: parsed.data.pagination?.items,
    releases: parsed.data.releases.slice(0, 40).flatMap((row) => {
      const release = discogsListing.safeParse(row);
      if (!release.success || (kind === "artist" && release.data.role !== "Main")) return [];
      const item = release.data;
      const releaseId = item.type === "master" ? item.main_release : item.id;
      return releaseId ? [{ ...item, id: releaseId }] : [];
    }),
  };
}

export async function lookupDiscogsEdition(id: number) {
  const parsed = discogsEdition.safeParse(await discogsCatalog(`/releases/${discogsId.parse(id)}`));
  if (!parsed.success)
    throw new CatalogError(502, "Discogs returned an unrecognized release record.");
  return parsed.data;
}

export async function discogsMasterEdition(id: number) {
  const parsed = z
    .object({ main_release: discogsId })
    .safeParse(await discogsCatalog(`/masters/${discogsId.parse(id)}`));
  if (!parsed.success) throw new CatalogError(502, "Discogs did not identify a main edition.");
  return parsed.data.main_release;
}

export async function discogsArtistNames(id: number) {
  const names = z
    .object({
      aliases: z.array(discogsNamed).nullish(),
      namevariations: z.array(discogsText).nullish(),
    })
    .safeParse(await discogsCatalog(`/artists/${discogsId.parse(id)}`));
  if (!names.success) return [];
  return [
    ...(names.data.aliases ?? []).slice(0, 80).map(({ name }) => name),
    ...(names.data.namevariations ?? []).slice(0, 80),
  ];
}
