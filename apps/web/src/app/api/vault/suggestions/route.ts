import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, requestJson } from "@/lib/api";
import { suggestionInput, submitVaultSuggestion } from "@/lib/vault-suggestions";

const command = suggestionInput.extend({ token: z.string().length(32) });

export async function POST(request: Request) {
  const parsed = command.safeParse(await requestJson(request));
  if (!parsed.success)
    return apiError(parsed.error.issues[0]?.message ?? "Enter a track title and source link.", 400);
  const { token, ...input } = parsed.data;
  const result = await submitVaultSuggestion(token, input);
  if (result === "missing")
    return apiError("This collection is no longer accepting suggestions.", 404);
  if (result === "full") return apiError("This collection’s suggestion queue is full.", 429);
  if (result === "duplicate") return apiError("This track has already been suggested.", 409);
  return NextResponse.json({ submitted: true }, { status: 201 });
}
