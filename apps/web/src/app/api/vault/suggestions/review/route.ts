import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, requestJson } from "@/lib/api";
import { browserOwner } from "@/lib/browser-owner";
import { reviewVaultSuggestion } from "@/lib/vault-suggestions";

const command = z.object({
  id: z.string().uuid(),
  decision: z.enum(["approved", "declined"]),
});

export async function POST(request: Request) {
  const owner = await browserOwner();
  if (!owner) return apiError("Suggestion not found.", 404);
  const parsed = command.safeParse(await requestJson(request));
  if (!parsed.success) return apiError("Choose a suggestion and a review decision.", 400);
  const { id, decision } = parsed.data;
  const result = await reviewVaultSuggestion(owner, id, decision);
  if (result === "missing") return apiError("Suggestion not found.", 404);
  if (result === "conflict") return apiError("This suggestion was already reviewed.", 409);
  return NextResponse.json({ reviewed: true });
}
