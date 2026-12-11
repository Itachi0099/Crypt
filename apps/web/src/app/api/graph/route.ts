import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { browserOwner } from "@/lib/browser-owner";
import { getInvestigation } from "@/lib/investigations";
import { investigationGraph } from "@/lib/investigation-graph";

export async function GET(request: Request) {
  const owner = await browserOwner();
  const id = new URL(request.url).searchParams.get("investigation");
  const job = owner && id && (await getInvestigation(owner, id));
  if (!job) return apiError("Investigation not found.", 404);

  return NextResponse.json({
    title: job.title,
    ...investigationGraph(job),
    findings: job.findings,
  });
}
