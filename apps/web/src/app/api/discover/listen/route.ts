import { CatalogError } from "@crypt/source-adapters";
import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { musicBrainzListeningRecord } from "@/lib/discovery-record";
import { lookupMusicBrainz } from "@/lib/musicbrainz";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const reference = musicBrainzListeningRecord(params.get("url") ?? "");
  const artist = musicBrainzListeningRecord(params.get("artist") ?? "");
  if (!reference) return apiError("Choose a MusicBrainz artist, release, or recording.", 400);
  try {
    const record = await lookupMusicBrainz(reference.kind, reference.id);
    if (
      !record.listeningLinks?.length &&
      reference.kind !== "artist" &&
      artist?.kind === "artist"
    ) {
      const profile = await lookupMusicBrainz("artist", artist.id);
      return NextResponse.json({ links: profile.listeningLinks ?? [], fromArtist: true });
    }
    return NextResponse.json({
      links: record.listeningLinks ?? [],
      fromArtist: reference.kind === "artist",
    });
  } catch (error) {
    return error instanceof CatalogError
      ? apiError(error.message, error.status)
      : apiError("Listening sources are temporarily unavailable.", 502);
  }
}
