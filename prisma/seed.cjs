const { PrismaClient } = require("@prisma/client");
const { toNfc, toCaseFoldedKey, toSkeletonKey } = require("../packages/core/dist");
const { demoClaims, demoEntities, demoEvidenceUrl } = require("../packages/source-adapters/dist");

const prisma = new PrismaClient();
const origin = "demo";
const fixtureDate = new Date("2025-01-01T00:00:00.000Z");

function nameFields(name) {
  return { rawName: name, nfcName: toNfc(name), caseFoldedKey: toCaseFoldedKey(name) };
}

function nameWithSkeleton(name) {
  return { ...nameFields(name), skeletonKey: toSkeletonKey(name) };
}

async function seed() {
  await prisma.$transaction(async (db) => {
    const entities = new Map(demoEntities.map((entity) => [entity.id, entity]));
    const byType = (type) => demoEntities.filter((entity) => entity.type === type);
    await db.artist.createMany({
      data: byType("Artist").map(({ id, name, description }) => ({
        id,
        dataOrigin: origin,
        ...nameWithSkeleton(name),
        bio: description,
      })),
      skipDuplicates: true,
    });
    await db.label.createMany({
      data: byType("Label").map(({ id, name }) => ({
        id,
        dataOrigin: origin,
        ...nameFields(name),
      })),
      skipDuplicates: true,
    });
    await db.alias.createMany({
      data: byType("Alias").map(({ id, name, artistId, description }) => ({
        id,
        artistId,
        dataOrigin: origin,
        ...nameWithSkeleton(name),
        contextNote: description,
      })),
      skipDuplicates: true,
    });
    await db.release.createMany({
      data: byType("Release").map(({ id, name, artistId, labelId, year }) => ({
        id,
        artistId,
        labelId,
        dataOrigin: origin,
        rawTitle: name,
        nfcTitle: toNfc(name),
        releaseType: id === "flood" ? "compilation" : "ep",
        releaseYear: year,
      })),
      skipDuplicates: true,
    });
    await db.source.createMany({
      data: [
        {
          id: "crypt-demo-catalog",
          name: "CRYPT demo catalog",
          sourceUri: demoEvidenceUrl("catalog"),
          dataOrigin: origin,
        },
      ],
      skipDuplicates: true,
    });
    await db.evidence.createMany({
      data: demoClaims.map(({ id, evidenceType, snippet, confidence }) => ({
        id,
        sourceId: "crypt-demo-catalog",
        sourceUri: demoEvidenceUrl(id),
        dataOrigin: origin,
        evidenceType,
        rawSnippet: snippet,
        confidence,
        observedAt: fixtureDate,
        retrievedAt: fixtureDate,
      })),
      skipDuplicates: true,
    });
    await db.relationship.createMany({
      data: demoClaims.map(({ id, kind, status, from, to, confidence }) => ({
        id,
        dataOrigin: origin,
        relationshipType: kind,
        assertionStatus: status,
        confidence,
        [`from${entities.get(from).type}Id`]: from,
        [`to${entities.get(to).type}Id`]: to,
      })),
      skipDuplicates: true,
    });
    await db.relationshipEvidence.createMany({
      data: demoClaims.map(({ id }) => ({
        relationshipId: id,
        evidenceId: id,
        dataOrigin: origin,
      })),
      skipDuplicates: true,
    });
    await db.relationshipReview.createMany({
      data: demoClaims.map(({ id, confidence }) => ({
        id,
        relationshipId: id,
        dataOrigin: origin,
        reviewerType: "system",
        action: "created",
        confidence,
        note: "Seeded from the demo catalog.",
        createdAt: fixtureDate,
      })),
      skipDuplicates: true,
    });
    await db.availabilitySnapshot.createMany({
      data: byType("Release")
        .filter(({ availability }) => availability)
        .map(({ id, availability, description }) => ({
          id,
          releaseId: id,
          dataOrigin: origin,
          state: availability,
          platformUri: demoEvidenceUrl(id),
          snapshotDate: fixtureDate,
          details: description,
        })),
      skipDuplicates: true,
    });
  });
}

seed()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
