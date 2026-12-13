import { CatalogError, searchInternetArchive } from "@crypt/source-adapters";
import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/api";
import { searchAudius } from "@/lib/audius";
import { discoverySources, sourceNames, type SourceResults } from "@/lib/discovery-sources";
import { searchMusicBrainz } from "@/lib/musicbrainz";
import { configuredPlatformSearch, searchNativePlatform } from "@/lib/platform-provider";

const querySchema = z.object({
  q: z.string().trim().max(120).default(""),
  kind: z.enum(["artist", "track", "release", "label", "archive", "genre"]).default("release"),
  by: z.enum(["artist", "label", "archive-credit"]).optional(),
  id: z.string().uuid().optional(),
  audio: z.literal("1").optional(),
  source: z.enum(["musicbrainz", "archive", "audius", "discogs"]).optional(),
});

export async function GET(request: Request) {
  const parsed = querySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) return apiError("Enter a catalog search of 1 to 120 characters.", 400);
  const { q, kind, by, id, audio, source } = parsed.data;
  if (!q && (kind !== "archive" || !audio))
    return apiError("Enter an artist, release, label, or genre.", 400);
  if (by && by !== "archive-credit" && !id)
    return apiError("An artist or label catalog ID is required.", 400);

  const choices = discoverySources(kind, by, configuredPlatformSearch().discogs);
  const selected = source ? choices.filter((choice) => choice === source) : choices;
  const sources = await Promise.all(
    selected.map(async (choice): Promise<SourceResults> => {
      const name = sourceNames[choice];
      try {
        if (choice === "archive")
          return {
            source: name,
            items: await searchInternetArchive(
              q,
              by === "archive-credit",
              Boolean(audio),
              kind === "genre"
            ),
          };
        if (choice === "musicbrainz" && kind !== "archive" && kind !== "genre")
          return {
            source: name,
            items: await searchMusicBrainz({
              query: q,
              kind,
              related:
                (by === "artist" || by === "label") && id ? { id, kind: by, name: q } : undefined,
            }),
          };
        if (choice === "audius" && kind !== "archive" && kind !== "genre" && kind !== "label")
          return { source: name, items: await searchAudius(kind, q) };
        if (choice === "discogs" && kind !== "archive" && kind !== "genre" && kind !== "track") {
          const matches = await searchNativePlatform("discogs", kind, q);
          return {
            source: name,
            items: matches.map(({ destination, title, year }) => ({
              id: destination.url,
              kind,
              source: name,
              name: title,
              url: destination.url,
              date: year,
              credits: [],
              related: [],
              tags: [],
            })),
          };
        }
        return { source: name, items: [] };
      } catch (error) {
        return {
          source: name,
          items: [],
          error:
            error instanceof CatalogError ? error.message : `${name} is temporarily unavailable.`,
        };
      }
    })
  );
  return NextResponse.json({ sources });
}
