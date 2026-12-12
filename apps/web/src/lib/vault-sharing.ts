import { randomBytes } from "node:crypto";
import { prisma } from "@crypt/database";

export const vaultShareToken = /^[A-Za-z0-9_-]{32}$/u;

export async function enableVaultSharing(ownerId: string, collectionId: string) {
  const token = randomBytes(24).toString("base64url");
  return prisma.$transaction(async (db) => {
    await db.vaultCollection.updateMany({
      where: { id: collectionId, ownerId, shareToken: null },
      data: { shareToken: token },
    });
    const collection = await db.vaultCollection.findFirst({
      where: { id: collectionId, ownerId },
      select: { shareToken: true },
    });
    return collection?.shareToken;
  });
}

export async function revokeVaultSharing(ownerId: string, collectionId: string) {
  const result = await prisma.vaultCollection.updateMany({
    where: { id: collectionId, ownerId },
    data: { shareToken: null },
  });
  return result.count > 0;
}

export async function getSharedVault(token: string) {
  if (!vaultShareToken.test(token)) return null;
  return prisma.vaultCollection.findUnique({
    where: { shareToken: token },
    select: {
      title: true,
      dataOrigin: true,
      items: {
        orderBy: [{ addedAt: "desc" }, { id: "desc" }],
        select: {
          id: true,
          discoverySnapshot: true,
          suggestion: { select: { title: true, url: true, note: true } },
          graphSnapshot: true,
          finding: {
            select: {
              discoveredEntityId: true,
              summaryText: true,
              relationship: {
                select: {
                  assertionStatus: true,
                  confidence: true,
                  toCatalogNode: { select: { name: true, sourceUrl: true } },
                  relationshipEvidence: {
                    orderBy: { evidenceId: "asc" },
                    select: {
                      evidence: {
                        select: {
                          id: true,
                          sourceUri: true,
                          dataOrigin: true,
                          rawSnippet: true,
                          source: { select: { name: true } },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });
}
