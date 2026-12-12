import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, requestJson } from "@/lib/api";
import { browserOwner } from "@/lib/browser-owner";
import { enableVaultSharing, revokeVaultSharing } from "@/lib/vault-sharing";

const command = z.object({
  action: z.enum(["enable", "revoke"]),
  collectionId: z.string().min(1).max(100),
});

export async function POST(request: Request) {
  const parsed = command.safeParse(await requestJson(request));
  if (!parsed.success) return apiError("Choose a collection and sharing action.", 400);
  const owner = await browserOwner();
  if (!owner) return apiError("Collection not found.", 404);

  const { action, collectionId } = parsed.data;
  if (action === "enable") {
    const token = await enableVaultSharing(owner, collectionId);
    return token
      ? NextResponse.json({ path: `/share/${token}` }, { headers: { "Cache-Control": "no-store" } })
      : apiError("Collection not found.", 404);
  }
  const changed = await revokeVaultSharing(owner, collectionId);
  return changed ? NextResponse.json({ path: null }) : apiError("Collection not found.", 404);
}
