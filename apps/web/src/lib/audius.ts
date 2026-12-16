import { catalogClient, CatalogError, publicUserAgent } from "@crypt/source-adapters";
import { z } from "zod";
import type { DiscoveryItem } from "./discovery-sources";

const request = catalogClient("Audius", 600, publicUserAgent);
const origin = "https://audius.co";
const user = z.object({
  id: z.string(),
  handle: z.string().regex(/^[a-zA-Z0-9_-]+$/),
  name: z.string().min(1).max(300),
});
const result = z.object({
  id: z.string(),
  permalink: z.string().regex(/^\/[a-zA-Z0-9_-]+\/(?:album\/)?[a-zA-Z0-9_-]+$/),
  title: z.string().min(1).max(500).optional(),
  playlist_name: z.string().min(1).max(500).optional(),
  genre: z.string().max(100).nullish(),
  user,
});
const response = z.object({
  data: z.object({
    tracks: z.array(z.unknown()),
    albums: z.array(z.unknown()),
    users: z.array(z.unknown()),
  }),
});

export async function searchAudius(
  kind: "artist" | "track" | "release",
  query: string
): Promise<DiscoveryItem[]> {
  const url = new URL("https://api.audius.co/v1/search/full");
  url.search = new URLSearchParams({ query, limit: "12", app_name: "Crypt" }).toString();
  const parsed = response.safeParse(await request(url));
  if (!parsed.success)
    throw new CatalogError(502, "Audius returned an unexpected search response.");
  if (kind === "artist")
    return parsed.data.data.users.flatMap((entry) => {
      const row = user.safeParse(entry);
      return row.success
        ? [
            {
              source: "Audius",
              kind,
              id: row.data.id,
              name: row.data.name,
              url: `${origin}/${row.data.handle}`,
              credits: [],
              tags: [],
              related: [],
            },
          ]
        : [];
    });
  const items = kind === "track" ? parsed.data.data.tracks : parsed.data.data.albums;
  return items.flatMap((entry) => {
    const row = result.safeParse(entry);
    if (!row.success) return [];
    const item = row.data;
    const name = kind === "track" ? item.title : item.playlist_name;
    if (!name) return [];
    return [
      {
        source: "Audius",
        kind,
        id: item.id,
        name,
        url: `${origin}${item.permalink}`,
        credits: [item.user.name],
        tags: item.genre ? [item.genre] : [],
        related: [],
      },
    ];
  });
}

const playableTrack = z.object({
  id: z.string().regex(/^[A-Za-z0-9]{1,30}$/),
  title: z.string().min(1).max(500),
  is_streamable: z.literal(true),
  access: z.object({ stream: z.literal(true) }),
});

export async function audiusTracks(kind: "artist" | "track" | "release", id: string) {
  const resource =
    kind === "artist"
      ? `users/${id}/tracks`
      : kind === "release"
        ? `playlists/${id}/tracks`
        : `tracks/${id}`;
  const url = new URL(`https://api.audius.co/v1/${resource}`);
  url.searchParams.set("app_name", "Crypt");
  if (kind !== "track") url.searchParams.set("limit", "12");
  const parsed = z
    .object({ data: z.union([z.array(z.unknown()), z.record(z.unknown())]) })
    .safeParse(await request(url));
  if (!parsed.success) throw new CatalogError(502, "Audius returned an unexpected track response.");
  const entries = Array.isArray(parsed.data.data) ? parsed.data.data : [parsed.data.data];
  return entries.slice(0, 12).flatMap((entry) => {
    const track = playableTrack.safeParse(entry);
    if (!track.success) return [];
    return [
      {
        id: track.data.id,
        title: track.data.title,
        url: `https://api.audius.co/v1/tracks/${track.data.id}/stream?app_name=Crypt`,
      },
    ];
  });
}
