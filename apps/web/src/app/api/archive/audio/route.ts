import {
  archiveIdentifier,
  archiveTracks,
  CatalogError,
  fetchArchiveAudio,
} from "@crypt/source-adapters";
import { apiError } from "@/lib/api";

let active = 0;

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const id = archiveIdentifier.safeParse(query.get("item"));
  const file = query.get("file");
  if (!id.success || !file || file.length > 255) return apiError("Invalid Archive recording.", 400);
  if (active >= 3) return apiError("Audio delivery is busy. Try again shortly.", 429);

  active++;
  try {
    const tracks = await archiveTracks(id.data);
    const track = tracks.find((entry) => entry.file === file);
    if (!track) return apiError("This recording is unavailable for audio analysis.", 404);
    return await fetchArchiveAudio(track, request.signal);
  } catch (error) {
    return apiError(
      error instanceof CatalogError
        ? error.message
        : "Internet Archive audio is temporarily unavailable.",
      error instanceof CatalogError ? error.status : 502
    );
  } finally {
    active--;
  }
}
