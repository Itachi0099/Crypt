import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "../client.js";

describe.skipIf(process.env.CRYPT_DB_INTEGRATION !== "1")("database constraints", () => {
  afterAll(() => prisma.$disconnect());

  it("rejects a relationship with more than one source endpoint", async () => {
    await expect(prisma.$executeRaw`
      INSERT INTO "Relationship" (id, "fromArtistId", "fromAliasId", "toLabelId",
        "relationshipType", "assertionStatus", "confidence", "updatedAt")
      VALUES ('constraint-invalid-endpoints', 'braille', 'alias-null', 'silt',
        'RELEASED_WITH', 'probable', 80, NOW())
    `).rejects.toMatchObject({ meta: { code: "23514" } });
  });

  it("rejects a real claim referencing a demo artist", async () => {
    await expect(prisma.$executeRaw`
      INSERT INTO "Relationship" (id, "dataOrigin", "fromArtistId", "toLabelId",
        "relationshipType", "assertionStatus", "confidence", "updatedAt")
      VALUES ('constraint-invalid-origin', 'real', 'braille', 'silt',
        'RELEASED_WITH', 'probable', 80, NOW())
    `).rejects.toMatchObject({ meta: { code: "23514" } });
  });

  it("rejects a relationship whose evidence is absent at commit", async () => {
    await expect(prisma.$executeRaw`
      INSERT INTO "Relationship" (id, "fromArtistId", "toLabelId", "relationshipType",
        "assertionStatus", "confidence", "updatedAt")
      VALUES ('constraint-no-evidence', 'braille', 'silt', 'RELEASED_WITH', 'probable', 80, NOW())
    `).rejects.toThrow(/requires evidence/);
  });

  it("retains an auditable path from an alias to its source", async () => {
    const claim = await prisma.relationship.findUniqueOrThrow({
      where: { id: "alias-credit" },
      include: {
        relationshipEvidence: { include: { evidence: { include: { source: true } } } },
        reviews: true,
      },
    });
    expect(claim.fromAliasId).toBe("alias-null");
    expect(claim.toArtistId).toBe("braille");
    expect(claim.relationshipEvidence[0]?.evidence.source.name).toBe("CRYPT demo catalog");
    expect(claim.reviews.some(({ action }) => action === "created")).toBe(true);
  });
});
