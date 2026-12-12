import { canonicalSha256 } from "@crypt/core";
import { prisma, type Prisma } from "@crypt/database";
import { evidenceHref } from "./evidence-link";
import type { DiscoveryRecord } from "./discovery-record";
import { getInvestigation, includedRelationship } from "./investigations";
import { investigationGraph } from "./investigation-graph";

export async function getVault(ownerId: string) {
  return prisma.vaultCollection.findMany({
    where: { ownerId },
    orderBy: { createdAt: "asc" },
    include: {
      suggestions: {
        where: { status: "pending" },
        orderBy: { createdAt: "asc" },
        select: { id: true, title: true, url: true, note: true },
      },
      items: {
        orderBy: { addedAt: "desc" },
        include: {
          suggestion: { select: { title: true, url: true, note: true } },
          finding: { include: { relationship: { include: includedRelationship(ownerId) } } },
        },
      },
    },
  });
}

export async function saveFinding(ownerId: string, findingId: string, collectionId?: string) {
  return prisma.$transaction(async (db) => {
    const finding = await db.finding.findFirst({
      where: { id: findingId, investigation: { ownerId } },
      select: { id: true, dataOrigin: true, discoveredArtistId: true, discoveredReleaseId: true },
    });
    if (!finding) return null;

    const target = await ownedCollection(db, ownerId, finding.dataOrigin, collectionId);
    if (!target) return null;

    await db.vaultItem.createMany({
      data: [
        {
          collectionId: target,
          dataOrigin: finding.dataOrigin,
          findingId,
          artistId: finding.discoveredArtistId,
          releaseId: finding.discoveredReleaseId,
        },
      ],
      skipDuplicates: true,
    });
    return { collectionId: target };
  });
}

export async function saveDiscoveryRecord(ownerId: string, find: DiscoveryRecord) {
  return prisma.$transaction(async (db) => {
    const target = await ownedCollection(db, ownerId, "real");
    if (!target) return null;
    await db.vaultItem.createMany({
      data: [
        {
          collectionId: target,
          dataOrigin: "real",
          discoveryKey: canonicalSha256([find.url, find.evidence.url, find.basis]),
          discoverySnapshot: find,
        },
      ],
      skipDuplicates: true,
    });
    return { collectionId: target };
  });
}

async function ownedCollection(
  db: Prisma.TransactionClient,
  ownerId: string,
  dataOrigin: "demo" | "real",
  id?: string
) {
  if (id) {
    const collection = await db.vaultCollection.findFirst({
      where: { id, ownerId, dataOrigin },
      select: { id: true },
    });
    return collection?.id;
  }
  const idForDefault = dataOrigin === "real" ? `saved-real-${ownerId}` : `saved-${ownerId}`;
  await db.vaultCollection.upsert({
    where: { id: idForDefault },
    create: {
      id: idForDefault,
      ownerId,
      dataOrigin,
      title: dataOrigin === "real" ? "Live discoveries" : "Saved discoveries",
    },
    update: {},
  });
  return idForDefault;
}

export async function saveGraph(
  ownerId: string,
  runId: string,
  relationshipIds: string[],
  collectionId?: string
) {
  const job = await getInvestigation(ownerId, runId);
  if (!job) return null;
  const requested = new Set(relationshipIds);
  const { rows, elements } = investigationGraph(job);
  const selected = rows.filter(({ relationshipId }) => requested.has(relationshipId));
  if (!selected.length || selected.length !== requested.size) return null;

  const names = new Map(
    elements
      .filter(({ group }) => group === "nodes")
      .map(({ data }) => [data.id, "label" in data ? data.label : data.id])
  );
  const selectedFindings = new Map(
    job.findings
      .filter(({ relationshipId }) => relationshipId !== null)
      .map((finding) => [finding.relationshipId, finding] as const)
  );
  const snapshot = {
    title: job.title,
    ...(job.dataOrigin === "real" && { dataOrigin: job.dataOrigin }),
    investigationId: job.id,
    relationships: selected.map((row) => {
      const finding = selectedFindings.get(row.relationshipId);
      return {
        ...row,
        score: finding?.discoveryScore ?? 0,
        evidence:
          finding?.relationship?.relationshipEvidence.map(({ evidence }) => ({
            id: evidence.id,
            source: evidence.source.name,
            snippet: evidence.rawSnippet,
            ...(finding?.relationship?.relationshipType.startsWith("DISCOGS_") && {
              observed: evidence.observedAt,
            }),
            ...(evidence.dataOrigin === "real" && { href: evidenceHref(evidence) }),
          })) ?? [],
      };
    }),
    nodes: elements
      .filter(({ group, data }) => group === "edges" && requested.has(data.id))
      .flatMap(({ data }) => ("source" in data ? [data.source, data.target] : []))
      .filter((id, index, all) => all.indexOf(id) === index)
      .map((id) => ({ id, name: names.get(id) ?? id })),
  };

  return prisma.$transaction(async (db) => {
    const target = await ownedCollection(db, ownerId, job.dataOrigin, collectionId);
    if (!target) return null;
    await db.vaultItem.createMany({
      data: [
        {
          collectionId: target,
          dataOrigin: job.dataOrigin,
          graphKey: canonicalSha256(snapshot),
          graphSnapshot: snapshot,
        },
      ],
      skipDuplicates: true,
    });
    return { collectionId: target };
  });
}
