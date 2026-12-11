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
