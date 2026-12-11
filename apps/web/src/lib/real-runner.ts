import { randomUUID } from "node:crypto";
import { canonicalSha256 } from "@crypt/core";
import { prisma, type Prisma } from "@crypt/database";
import { validateStateTransition } from "@crypt/discovery";
import { CatalogError } from "@crypt/source-adapters";
import { liveExcavationMatches } from "./excavation-platforms";
import { elapsedActive, lockInvestigation } from "./investigation-state";
import { catalogNode, resolveCatalogSeed, type CatalogRef, type RealNode } from "./real-catalog";
import {
  executeRealTask,
  initialRealTasks,
  researchTask,
  type ResearchTask,
} from "./real-research";

const limits = { maxDepth: 2, maxTasks: 19, maxRequests: 27, timeoutSeconds: 160 };
const maxClaims = 100;
const maxAudioCandidates = 4;
const dataOrigin = "real" as const;
const researchTimeout = 47_000;

const engineLabel = {
  "source-record": "Catalog source record",
  "native-platform": "Direct platform search",
  "platform-links": "Cross-platform links",
  "discogs-catalog": "Discogs artist and label catalogs",
  "archive-crosslink": "Cross-check the Archive release",
  musicbrainz: "MusicBrainz credits and labels",
  archive: "Internet Archive netlabels",
  "compare-audio": "Audio comparison",
} as const;

function taskKey(payload: ResearchTask) {
  // A target only needs to be browsed once, even if more than one release leads to it.
  const key =
    payload.type === "native-platform"
      ? [payload.input.source, payload.target.id]
      : payload.type === "musicbrainz" ||
          payload.type === "platform-links" ||
          payload.type === "discogs-catalog"
        ? payload.target.id
        : payload.type === "compare-audio"
          ? payload.release.id
          : payload.type === "archive"
            ? { query: payload.query, via: payload.via }
            : payload.item.id;
  return canonicalSha256({ type: payload.type, key });
}

const requestCost = (type: ResearchTask["type"]) =>
  type === "source-record"
    ? 0
    : type === "discogs-catalog"
      ? 7
      : type === "compare-audio"
        ? 4
        : ["musicbrainz", "platform-links", "archive-crosslink", "native-platform"].includes(type)
          ? 2
          : 1;

function taskData(
  investigationId: string,
  seed: RealNode,
  task: ResearchTask,
  depth: number
): Prisma.InvestigationTaskCreateManyInput {
  const target =
    task.type === "musicbrainz" ||
    task.type === "native-platform" ||
    task.type === "discogs-catalog"
      ? task.target
      : task.type === "compare-audio"
        ? task.release
        : seed;
  const engineName =
    task.type === "native-platform"
      ? `${task.input.source === "discogs" ? "Discogs" : "SoundCloud"} search · ${task.target.name}`
      : task.type === "archive"
        ? `${engineLabel.archive} · ${task.query}`
        : task.type === "compare-audio"
          ? `${engineLabel[task.type]} · ${task.release.name}`
          : engineLabel[task.type];
  return {
    investigationId,
    dataOrigin,
    depth,
    engineName,
    targetEntityId: target.id,
    targetEntityType: target.kind,
    dedupKey: taskKey(task),
    research: JSON.parse(JSON.stringify(task)) as Prisma.InputJsonValue,
  };
}

export async function createRealInvestigation(ownerId: string, ref: CatalogRef) {
  const seed = await resolveCatalogSeed(ref);
  const plan = initialRealTasks(seed);
  const now = new Date();
  return prisma.$transaction(async (db) => {
    await db.catalogNode.upsert({
      where: { id: seed.node.id },
      create: { ...seed.node, dataOrigin },
      update: { name: seed.node.name, tags: seed.node.tags },
    });
    const job = await db.investigation.create({
      data: {
        dataOrigin,
        ownerId,
        title: seed.node.name,
        targetEntityId: seed.node.id,
        targetEntityType: seed.node.kind,
        ...limits,
        state: "running",
        startedAt: now,
        activeSince: now,
        engines: Object.values(engineLabel),
      },
    });
    for (const [priority, step] of plan.entries()) {
      await db.investigationTask.create({
        data: {
          ...taskData(job.id, seed.node, step, 1),
          createdAt: new Date(now.getTime() + priority),
        },
      });
    }
    return job;
  });
}

type RealResult = Awaited<ReturnType<typeof executeRealTask>>;

async function claimTask(id: string) {
  return prisma.$transaction(async (db) => {
    const job = await lockInvestigation(db, id);
    if (!job || job.state !== "running" || job.dataOrigin !== "real")
      return { type: "stop" } as const;

    const now = new Date();
    await db.investigationTask.updateMany({
      where: { investigationId: id, state: "running", leaseUntil: { lte: now } },
      data: { state: "pending", leaseToken: null, leaseUntil: null },
    });
    const active = await db.investigationTask.findFirst({
      where: { investigationId: id, state: "running" },
      select: { id: true },
    });
    const left = job.timeoutSeconds * 1000 - elapsedActive(job);
    if (active && left > 0) return { type: "wait" } as const;

    const task =
      left > 0
        ? await db.investigationTask.findFirst({
            where: { investigationId: id, state: "pending" },
            orderBy: [{ depth: "asc" }, { createdAt: "asc" }, { id: "asc" }],
          })
        : null;
    if (!task) {
      await db.investigationTask.updateMany({
        where: { investigationId: id, state: { in: ["pending", "running"] } },
        data: { state: "skipped", leaseUntil: null, leaseToken: null },
      });
      const state =
        !job.completedTasks && (job.failedTasks > 0 || left <= 0) ? "failed" : "completed";
      await db.investigation.update({
        where: { id },
        data: {
          state: validateStateTransition(job.state, state),
          finishedAt: now,
          activeSince: null,
          activeMillis: elapsedActive(job),
        },
      });
      return { type: "stop" } as const;
    }

    const seed = catalogNode.parse(
      await db.catalogNode.findUniqueOrThrow({ where: { id: job.targetEntityId } })
    );
    const leaseToken = randomUUID();
    const time = Math.min(left, researchTimeout);
    await db.investigationTask.update({
      where: { id: task.id },
      data: { state: "running", leaseToken, leaseUntil: new Date(now.getTime() + time + 5000) },
    });
    return { type: "claimed", task, seed, leaseToken, time, started: now.getTime() } as const;
  });
}

type Claim = Extract<Awaited<ReturnType<typeof claimTask>>, { type: "claimed" }>;
const unique = <T extends { id: string }>(values: T[]) => [
  ...new Map(values.map((value) => [value.id, value])).values(),
];
const releaseGate = 55;

async function persistClaims(db: Prisma.TransactionClient, worker: Claim, result: RealResult) {
  const { task } = worker;
  const remaining =
    maxClaims - (await db.finding.count({ where: { investigationId: task.investigationId } }));
  const claims = result.claims
    .filter(({ confidence }) => confidence >= releaseGate)
    .slice(0, Math.max(remaining, 0));
  if (!claims.length) return;

  const stamp = new Date();
  const rows = claims.flatMap((claim) => {
    const id = `relationship-${canonicalSha256([claim.from.id, claim.to.id, claim.kind])}`;
    const sources = claim.referenceSource ? [claim.source, claim.referenceSource] : [claim.source];
    return sources.map((entry) => {
      const source = {
        id: `source-${canonicalSha256([entry.name, entry.url])}`,
        name: entry.name,
        sourceUri: entry.url,
        dataOrigin,
      };
      const evidence = {
        id: `evidence-${canonicalSha256([id, source.id, entry.quote])}`,
        sourceId: source.id,
        sourceUri: source.sourceUri,
        evidenceType: entry.type,
        rawSnippet: entry.quote,
        confidence: claim.confidence,
        observedAt: stamp,
        retrievedAt: stamp,
        dataOrigin,
      };
      return { id, source, evidence, claim };
    });
  });
  await db.catalogNode.createMany({
    data: unique(
      claims.flatMap(({ from, to }) => [
        { ...from, dataOrigin },
        { ...to, dataOrigin },
      ])
    ),
    skipDuplicates: true,
  });
  await db.source.createMany({
    data: unique(rows.map(({ source }) => source)),
    skipDuplicates: true,
  });
  await db.evidence.createMany({
    data: unique(rows.map(({ evidence }) => evidence)),
    skipDuplicates: true,
  });
  await db.relationship.createMany({
    data: unique(
      rows.map(({ id, claim }) => ({
        id,
        dataOrigin,
        fromCatalogNodeId: claim.from.id,
        toCatalogNodeId: claim.to.id,
        relationshipType: claim.kind,
        assertionStatus: claim.status,
        confidence: claim.confidence,
      }))
    ),
    skipDuplicates: true,
  });
  await db.relationshipEvidence.createMany({
    data: rows.map(({ id, evidence }) => ({
      relationshipId: id,
      evidenceId: evidence.id,
      dataOrigin,
    })),
    skipDuplicates: true,
  });
  await db.finding.createMany({
    data: rows.map(({ id, claim }) => ({
      dataOrigin,
      investigationId: task.investigationId,
      relationshipId: id,
      discoveredEntityId: claim.to.id,
      depth: task.depth,
      engineName: task.engineName,
      discoveryScore: claim.score,
      similarityBasis: claim.basis,
      soundSimilarity: claim.basis === "audio" ? claim.score : 0,
      identityUniqueness: 0,
      obscurity: 0,
      archiveSignificance: 0,
      connectionRelevance: claim.basis === "audio" ? 0 : claim.score,
      gatingConfidence: claim.confidence,
      summaryText: claim.source.quote,
    })),
    skipDuplicates: true,
  });
}

async function persistFollowups(
  db: Prisma.TransactionClient,
  worker: Claim,
  next: ResearchTask[],
  budget: { maxTasks: number; maxRequests: number; maxDepth: number }
) {
  if (!next.length || worker.task.depth >= budget.maxDepth) return;
  const id = worker.task.investigationId;
  const existing = await db.investigationTask.findMany({
    where: { investigationId: id },
    select: { dedupKey: true, research: true },
  });
  const have = new Set(existing.map(({ dedupKey }) => dedupKey));
  const planned = existing.flatMap(({ research }) => {
    const task = researchTask.safeParse(research);
    return task.success ? [task.data] : [];
  });
  let tokens =
    budget.maxRequests - planned.reduce((count, item) => count + requestCost(item.type), 0);
  let audio = planned.filter(({ type }) => type === "compare-audio").length;
  const tasks: Prisma.InvestigationTaskCreateManyInput[] = [];
  for (const followup of next) {
    const cost = requestCost(followup.type);
    const key = taskKey(followup);
    if (have.has(key) || cost > tokens || existing.length + tasks.length >= budget.maxTasks)
      continue;
    if (followup.type === "compare-audio" && audio >= maxAudioCandidates) continue;
    tokens -= cost;
    if (followup.type === "compare-audio") audio++;
    have.add(key);
    tasks.push(taskData(id, worker.seed, followup, worker.task.depth + 1));
  }
  if (tasks.length) await db.investigationTask.createMany({ data: tasks, skipDuplicates: true });
}

async function finish(
  worker: Claim,
  result: RealResult | undefined,
  error: unknown,
  matched: boolean
) {
  const { task, leaseToken } = worker;
  return prisma.$transaction(
    async (db) => {
      const job = await lockInvestigation(db, task.investigationId);
      if (!job || job.state === "cancelled") return;
      const leased = await db.investigationTask.findFirst({
        where: { id: task.id, state: "running", leaseToken },
        select: { id: true },
      });
      if (!leased) return;
      if (job.state !== "running") {
        await db.investigationTask.update({
          where: { id: task.id },
          data: { state: "pending", leaseToken: null, leaseUntil: null },
        });
        return;
      }

      if (result) {
        await persistClaims(db, worker, result);
        await persistFollowups(db, worker, result.followups, job);
      }
      await db.investigationTask.update({
        where: { id: task.id },
        data: {
          state: result ? "completed" : "failed",
          outcome: result
            ? result.claims.length || matched
              ? "success"
              : "no_results"
            : error instanceof CatalogError && error.status === 429
              ? "rate_limited"
              : error instanceof CatalogError && [401, 403].includes(error.status)
                ? "auth_required"
                : "temporarily_unavailable",
          errorMessage: error instanceof Error ? error.message.slice(0, 240) : undefined,
          executionTimeMs: Date.now() - worker.started,
          leaseUntil: null,
          leaseToken: null,
        },
      });
      await db.investigation.update({
        where: { id: job.id },
        data: result ? { completedTasks: { increment: 1 } } : { failedTasks: { increment: 1 } },
      });
    },
    { timeout: 15_000 }
  );
}

export async function advanceRealInvestigation(id: string) {
  const worker = await claimTask(id);
  if (worker.type === "stop") return false;
  if (worker.type === "wait") return true;
  let result: RealResult | undefined;
  let error: unknown;
  let matched = false;
  try {
    const signal = AbortSignal.timeout(worker.time);
    const data = researchTask.parse(worker.task.research);
    if (data.type === "native-platform") {
      const matches = await liveExcavationMatches(worker.task.id, data.input);
      matched = matches.length > 0;
      result = { claims: [], followups: [] };
    } else {
      result = await executeRealTask(data, worker.seed, signal);
    }
    signal.throwIfAborted();
  } catch (caught) {
    result = undefined;
    error = caught;
  }
  await finish(worker, result, error, matched);
  return true;
}
