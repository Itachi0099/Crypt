import { prisma } from "@crypt/database";
import { CatalogError } from "@crypt/source-adapters";
import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/api";
import { browserOwner } from "@/lib/browser-owner";
import { liveExcavationMatches } from "@/lib/excavation-platforms";
import { configuredPlatformSearch } from "@/lib/platform-provider";
import { researchTask } from "@/lib/real-research";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const ownerId = await browserOwner();
  const { id } = await params;
  if (!ownerId || !z.string().uuid().safeParse(id).success)
    return apiError("Investigation not found.", 404);
  const job = await prisma.investigation.findFirst({
    where: { id, ownerId, dataOrigin: "real" },
    select: {
      state: true,
      tasks: {
        where: {
          OR: ["Discogs", "SoundCloud"].map((source) => ({
            engineName: { startsWith: `${source} search · ` },
          })),
        },
        select: { id: true, state: true, research: true, errorMessage: true },
      },
    },
  });
  if (!job) return apiError("Investigation not found.", 404);
  const configured = configuredPlatformSearch();
  const searches = await Promise.all(
    job.tasks.map(async (task) => {
      const parsed = researchTask.safeParse(task.research);
      if (!parsed.success || parsed.data.type !== "native-platform") return null;
      const { input } = parsed.data;
      const { source, name, catalogUrl, relationships } = input;
      const details = { id: task.id, state: task.state, source, name, catalogUrl };
      if (!configured[source]) return { ...details, error: "Credentials are missing." };
      if (task.state !== "completed") return { ...details, error: task.errorMessage ?? undefined };
      try {
        const matches = await liveExcavationMatches(task.id, input);
        return {
          ...details,
          matches,
          relationshipUrl: relationships.length ? `${catalogUrl}/relationships` : undefined,
        };
      } catch (error) {
        return {
          ...details,
          error:
            error instanceof CatalogError
              ? error.message
              : "The platform search is temporarily unavailable.",
        };
      }
    })
  );
  return NextResponse.json(
    { configured, active: job.state === "running", searches: searches.filter(Boolean) },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}
