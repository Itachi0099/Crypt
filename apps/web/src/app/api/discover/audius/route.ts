import { CatalogError } from "@crypt/source-adapters";
import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/api";
import { audiusTracks } from "@/lib/audius";

const query = z.object({
  kind: z.enum(["artist", "track", "release"]),
  id: z.string().regex(/^[A-Za-z0-9]{1,30}$/),
});

export async function GET(request: Request) {
  const params = query.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!params.success) return apiError("Choose an Audius artist, release, or track.", 400);
  try {
    const { kind, id } = params.data;
    return NextResponse.json({ tracks: await audiusTracks(kind, id) });
  } catch (error) {
    return error instanceof CatalogError
      ? apiError(error.message, error.status)
      : apiError("Audius listening is temporarily unavailable.", 502);
  }
}
