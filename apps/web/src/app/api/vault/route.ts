import { prisma } from "@crypt/database";
import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, requestJson } from "@/lib/api";
import { browserOwner } from "@/lib/browser-owner";
import { discoveryRecord } from "@/lib/discovery-record";
import { getVault, saveDiscoveryRecord, saveFinding, saveGraph } from "@/lib/vault";

const commandSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create"),
    title: z.string().trim().min(1).max(80),
    origin: z.enum(["demo", "real"]).default("demo"),
  }),
  z.object({
    action: z.literal("rename"),
    id: z.string().min(1).max(100),
    title: z.string().trim().min(1).max(80),
  }),
  z.object({
    action: z.literal("save"),
    findingId: z.string().uuid(),
    collectionId: z.string().max(100).optional(),
  }),
  z.object({
    action: z.literal("save-graph"),
    investigationId: z.string().uuid(),
    relationshipIds: z.array(z.string().min(1).max(100)).min(1).max(200),
    collectionId: z.string().max(100).optional(),
  }),
  z.object({ action: z.literal("save-discovery"), find: discoveryRecord }),
  z.object({ action: z.literal("remove"), id: z.string().uuid() }),
]);

export async function GET() {
  const owner = await browserOwner();
  return NextResponse.json(owner ? await getVault(owner) : []);
}

export async function POST(request: Request) {
  const parsed = commandSchema.safeParse(await requestJson(request));
  if (!parsed.success) return apiError("Invalid vault action.", 400);
  const command = parsed.data;
  const ownerId = (await browserOwner(true))!;

  switch (command.action) {
    case "create": {
      const { id } = await prisma.vaultCollection.create({
        data: { ownerId, title: command.title, dataOrigin: command.origin },
      });
      return NextResponse.json({ id }, { status: 201 });
    }
    case "rename": {
      const result = await prisma.vaultCollection.updateMany({
        where: { id: command.id, ownerId },
        data: { title: command.title },
      });
      return result.count
        ? NextResponse.json({ ok: true })
        : apiError("Collection not found.", 404);
    }
    case "save": {
      const saved = await saveFinding(ownerId, command.findingId, command.collectionId);
      return saved ? NextResponse.json(saved) : apiError("Finding or collection not found.", 404);
    }
    case "save-graph": {
      const saved = await saveGraph(
        ownerId,
        command.investigationId,
        command.relationshipIds,
        command.collectionId
      );
      return saved
        ? NextResponse.json(saved)
        : apiError("The graph or collection was not found.", 404);
    }
    case "save-discovery": {
      const saved = await saveDiscoveryRecord(ownerId, command.find);
      return saved ? NextResponse.json(saved) : apiError("Could not save this discovery.", 500);
    }
    case "remove": {
      const result = await prisma.vaultItem.deleteMany({
        where: { id: command.id, collection: { ownerId } },
      });
      return result.count
        ? NextResponse.json({ ok: true })
        : apiError("Vault item not found.", 404);
    }
  }
}
