import { CatalogError } from "@crypt/source-adapters";
import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { musicBrainzListeningRecord } from "@/lib/discovery-record";
import { lookupMusicBrainz } from "@/lib/musicbrainz";

export async function GET(request: Request) {
  const url = new URL(request.url).searchParams.get("url") ?? "";
  const reference = musicBrainzListeningRecord(url);
  if (!reference) return apiError("Choose a MusicBrainz release or recording.", 400);
  try {
    const record = await lookupMusicBrainz(reference.kind, reference.id);
    return NextResponse.json({ links: record.listeningLinks ?? [] });
  } catch (error) {
    return error instanceof CatalogError
      ? apiError(error.message, error.status)
      : apiError("Listening sources are temporarily unavailable.", 502);
  }
}
