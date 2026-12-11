import { searchMusicBrainz } from "@/lib/musicbrainz";
import { CatalogError, searchInternetArchive } from "@crypt/source-adapters";
import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/api";

const querySchema = z.object({
  q: z.string().trim().max(120).default(""),
  kind: z.enum(["artist", "track", "release", "label", "archive"]).default("release"),
  by: z.enum(["artist", "label", "archive-credit"]).optional(),
  id: z.string().uuid().optional(),
  audio: z.literal("1").optional(),
  source: z.enum(["musicbrainz", "archive"]).optional(),
});

export async function GET(request: Request) {
  const parsed = querySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) return apiError("Enter a catalog search of 1 to 120 characters.", 400);
  const { q, kind, by, id, audio, source } = parsed.data;
  if (!q && (kind !== "archive" || !audio))
    return apiError("Enter an artist, release, label, or genre.", 400);
  if (by && by !== "archive-credit" && !id)
    return apiError("An artist or label catalog ID is required.", 400);

  const jobs = [];
  if (source !== "archive" && kind !== "archive" && by !== "archive-credit") {
    jobs.push({
      name: "MusicBrainz",
      result: searchMusicBrainz({
        query: q,
        kind,
        related: by && id ? { id, kind: by, name: q } : undefined,
      }),
    });
  }
  if (
    source !== "musicbrainz" &&
    ((kind === "release" && !by) || kind === "archive" || by === "archive-credit")
  ) {
    jobs.push({
      name: "Internet Archive",
      result: searchInternetArchive(q, by === "archive-credit", Boolean(audio)),
    });
  }
  const completed = await Promise.all(
    jobs.map(async ({ name, result }) => {
      try {
        return { source: name, items: await result };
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
  return NextResponse.json({ sources: completed });
}
