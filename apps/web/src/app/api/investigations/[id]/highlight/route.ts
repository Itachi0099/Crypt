import { prisma } from "@crypt/database";
import { NextResponse } from "next/server";
import { CatalogError } from "@crypt/source-adapters";
import { z } from "zod";
import { apiError } from "@/lib/api";
import { recordingForHighlight } from "@/lib/audio-highlights";
import { browserOwner } from "@/lib/browser-owner";
import { catalogNode } from "@/lib/real-catalog";
import { renderAudioHighlight } from "@/lib/server-audio";

export const maxDuration = 55;

const uuid = z.string().uuid();
const listenable = (kind?: string) => kind === "Track" || kind === "Release" || kind === "Artist";
const rendered = new Map<
  string,
  { value: Awaited<ReturnType<typeof renderAudioHighlight>>; expires: number }
>();
let active = 0;

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ownerId = await browserOwner();
  if (!ownerId || !uuid.safeParse(id).success) return apiError("Excavation not found.", 404);
  const requestedNode = new URL(request.url).searchParams.get("node");
  if (requestedNode !== null && !/^catalog-[a-f0-9]{64}$/u.test(requestedNode))
    return apiError("Invalid catalog record.", 400);

  const job = await prisma.investigation.findFirst({
    where: { id, ownerId, dataOrigin: "real" },
    select: { targetEntityId: true },
  });
  if (!job) return apiError("Excavation not found.", 404);
  const nodeId = requestedNode ?? job.targetEntityId;
  if (nodeId !== job.targetEntityId) {
    const belongsToRun = await prisma.finding.findFirst({
      where: {
        investigationId: id,
        relationship: {
          is: {
            isRevoked: false,
            OR: [{ fromCatalogNodeId: nodeId }, { toCatalogNodeId: nodeId }],
          },
        },
      },
      select: { id: true },
    });
    if (!belongsToRun) return apiError("Catalog record not found in this excavation.", 404);
  }
  const target = await prisma.catalogNode.findUnique({ where: { id: nodeId } });
  const node = catalogNode.safeParse(target);
  if (!node.success || !listenable(node.data.kind))
    return apiError("Pick an artist, release, or recording.", 404);
  if (active >= 3) return apiError("Highlight playback is busy. Try again in a moment.", 429);

  active++;
  try {
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(45_000)]);
    const result = await recordingForHighlight(node.data, signal);
    if (!("track" in result))
      return NextResponse.json(
        { ...result, query: result.query.slice(0, 180) },
        { headers: { "Cache-Control": "private, no-store" } }
      );
    const { track, matched } = result;
    const key = JSON.stringify([track.archiveId, track.file, track.bytes, track.licenseUrl]);
    const cached = rendered.get(key);
    const highlight =
      cached && cached.expires > Date.now()
        ? cached.value
        : await renderAudioHighlight(track, signal);
    if (highlight !== cached?.value) {
      rendered.delete(key);
      rendered.set(key, { value: highlight, expires: Date.now() + 5 * 60_000 });
      if (rendered.size > 16) {
        const oldest = rendered.keys().next();
        if (!oldest.done) rendered.delete(oldest.value);
      }
    }

    return new Response(highlight.audio, {
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "X-Crypt-Highlight": encodeURIComponent(
          JSON.stringify({
            track: track.title.slice(0, 240),
            release: track.release.slice(0, 240),
            artist: track.creator.slice(0, 180),
            sourceUrl: track.sourceUrl,
            licenseUrl: track.licenseUrl,
            start: highlight.start,
            duration: highlight.duration,
            scanned: highlight.scanned,
            matched,
          })
        ),
      },
    });
  } catch (error) {
    return apiError(
      error instanceof CatalogError
        ? error.message
        : "The audio highlight is temporarily unavailable.",
      error instanceof CatalogError ? error.status : 502
    );
  } finally {
    active--;
  }
}
