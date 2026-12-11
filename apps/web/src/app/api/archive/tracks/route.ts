import { archiveIdentifier, archiveTracks, CatalogError } from "@crypt/source-adapters";
import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";

export async function GET(request: Request) {
  const id = archiveIdentifier.safeParse(new URL(request.url).searchParams.get("item"));
  if (!id.success) return apiError("Invalid Archive item.", 400);
  try {
    return NextResponse.json({ tracks: await archiveTracks(id.data) });
  } catch (error) {
    return apiError(
      error instanceof CatalogError
        ? error.message
        : "Internet Archive is temporarily unavailable.",
      error instanceof CatalogError ? error.status : 502
    );
  }
}
