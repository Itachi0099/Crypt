import { lookupMusicBrainzPlatform } from "@/lib/musicbrainz";
import { CatalogError, classifyPlatformUrl } from "@crypt/source-adapters";
import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/api";
import {
  configuredPlatformSearch,
  fetchPlatformPreview,
  searchNativePlatform,
} from "@/lib/platform-provider";

const querySchema = z.object({
  url: z.string().trim().min(1).max(700).optional(),
  mode: z.enum(["lookup", "preview"]).default("lookup"),
  source: z.enum(["discogs", "soundcloud"]).optional(),
  q: z.string().trim().min(1).max(120).optional(),
  kind: z.enum(["artist", "track", "release", "label"]).default("artist"),
});
const noStore = { headers: { "Cache-Control": "no-store" } };
const message = (error: unknown) =>
  error instanceof CatalogError ? error.message : "This source is temporarily unavailable.";

export async function GET(request: Request) {
  const parsed = querySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success)
    return apiError("Enter a supported music platform URL or search query.", 400);
  const input = parsed.data;
  if (input.source) {
    if (!input.q) return apiError("Enter a platform search query.", 400);
    try {
      return NextResponse.json(
        { items: await searchNativePlatform(input.source, input.kind, input.q) },
        noStore
      );
    } catch (error) {
      return apiError(message(error), error instanceof CatalogError ? error.status : 502);
    }
  }
  if (!input.url) return NextResponse.json({ configured: configuredPlatformSearch() }, noStore);
  const destination = classifyPlatformUrl(input.url);
  if (!destination)
    return apiError(
      "Use a public Bandcamp, SoundCloud, or Discogs artist, release, or track URL.",
      400
    );
  const [lookup, preview] = await Promise.allSettled([
    input.mode === "lookup" ? lookupMusicBrainzPlatform(input.url) : Promise.resolve([]),
    fetchPlatformPreview(destination),
  ]);
  return NextResponse.json(
    {
      destination,
      matches: lookup.status === "fulfilled" ? lookup.value : [],
      preview: preview.status === "fulfilled" ? preview.value : null,
      ...(lookup.status === "rejected" && { catalogError: message(lookup.reason) }),
      ...(preview.status === "rejected" && { previewError: message(preview.reason) }),
    },
    noStore
  );
}
