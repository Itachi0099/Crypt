import { InvalidStateTransitionError } from "@crypt/discovery";
import { after, NextResponse } from "next/server";
import { z } from "zod";
import { apiError, requestJson } from "@/lib/api";
import { browserOwner } from "@/lib/browser-owner";
import { controlInvestigation, getInvestigation, runInvestigation } from "@/lib/investigations";

export const maxDuration = 180;

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Context) {
  const owner = await browserOwner();
  const { id } = await params;
  const job = owner && (await getInvestigation(owner, id));
  if (!job) return apiError("Investigation not found.", 404);
  const now = Date.now();
  const hasWorker = job.tasks.some(
    ({ state, leaseUntil }) => state === "running" && leaseUntil && Date.parse(leaseUntil) > now
  );
  if (job.state === "running" && !hasWorker && now - Date.parse(job.updatedAt) >= 10_000)
    after(() => runInvestigation(id));
  return NextResponse.json(job);
}

export async function PATCH(request: Request, { params }: Context) {
  const owner = await browserOwner();
  if (!owner) return apiError("Investigation not found.", 404);
  const parsed = z
    .object({ action: z.enum(["pause", "resume", "cancel"]) })
    .safeParse(await requestJson(request));
  if (!parsed.success) return apiError("Unknown investigation action.", 400);
  const { id } = await params;
  try {
    const job = await controlInvestigation(id, owner, parsed.data.action);
    if (!job) return apiError("Investigation not found.", 404);
    if (job.state === "running") after(() => runInvestigation(id));
    return NextResponse.json({ state: job.state });
  } catch (error) {
    if (error instanceof InvalidStateTransitionError)
      return apiError("The investigation state changed. Refresh its progress.", 409);
    throw error;
  }
}
