import { CatalogError } from "@crypt/source-adapters";
import { after, NextResponse } from "next/server";
import { apiError, requestJson } from "@/lib/api";
import { browserOwner } from "@/lib/browser-owner";
import { catalogRef } from "@/lib/real-catalog";
import { createRealInvestigation } from "@/lib/real-runner";
import { z } from "zod";
import { investigationConfig } from "@/lib/investigation-config";
import { createInvestigation, recentInvestigations, runInvestigation } from "@/lib/investigations";

export const maxDuration = 180;

export async function GET() {
  const owner = await browserOwner();
  return NextResponse.json(owner ? await recentInvestigations(owner) : []);
}

export async function POST(request: Request) {
  const body = await requestJson(request);
  const real = z.object({ catalog: catalogRef }).safeParse(body);
  if (real.success) {
    try {
      const owner = (await browserOwner(true))!;
      const job = await createRealInvestigation(owner, real.data.catalog);
      after(() => runInvestigation(job.id));
      return NextResponse.json({ id: job.id }, { status: 201 });
    } catch (error) {
      if (error instanceof CatalogError) return apiError(error.message, error.status);
      throw error;
    }
  }
  const parsed = investigationConfig.safeParse(body);
  if (!parsed.success)
    return apiError("Select a starting point and valid investigation limits.", 400);
  const owner = (await browserOwner(true))!;
  const job = await createInvestigation(owner, parsed.data);
  if (!job) return apiError("The starting point was not found in the demo catalog.", 404);

  after(() => runInvestigation(job.id));
  return NextResponse.json({ id: job.id }, { status: 201 });
}
