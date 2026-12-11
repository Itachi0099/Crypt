import { CatalogError } from "@crypt/source-adapters";
import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { bandcampPlayer } from "@/lib/bandcamp-player";

let active = 0;

export async function GET(request: Request) {
  const url = new URL(request.url).searchParams.get("url");
  if (!url || url.length > 700) return apiError("Choose a Bandcamp track or album.", 400);
  if (active >= 4) return apiError("Bandcamp is busy. Try again shortly.", 429);
  active++;
  try {
    return NextResponse.json(await bandcampPlayer(url, request.signal), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return apiError(
      error instanceof CatalogError ? error.message : "Bandcamp’s player could not be loaded.",
      error instanceof CatalogError ? error.status : 502
    );
  } finally {
    active--;
  }
}
