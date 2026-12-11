import { prisma, type Prisma } from "@crypt/database";
import {
  generateTaskDedupKey,
  scoreDemoDiscovery,
  validateStateTransition,
} from "@crypt/discovery";
import { RankingConfigSchema } from "@crypt/ranking";
import {
  demoAdapters,
  demoClaims,
  demoEntities,
  SourceResultSchema,
  type DemoEngine,
  type DemoEntity,
} from "@crypt/source-adapters";
import type { InvestigationConfig } from "./investigation-config";

import { elapsedActive, lockInvestigation } from "./investigation-state";
import { advanceRealInvestigation } from "./real-runner";

const catalog = new Map(demoEntities.map((entity) => [entity.id, entity]));
const claims = new Map(demoClaims.map((claim) => [claim.id, claim]));
const rankingConfig = process.env.CRYPT_RANKING_CONFIG
  ? RankingConfigSchema.parse(JSON.parse(process.env.CRYPT_RANKING_CONFIG))
  : undefined;

function tasksFor(id: string, entity: DemoEntity, depth: number, engines: string[]) {
  return engines.map((engineName) => {
    const task = { engineName, targetEntityType: entity.type, targetEntityId: entity.id, depth };
    // A breadth-first queue visits the shallowest occurrence first.
    return { ...task, investigationId: id, dedupKey: generateTaskDedupKey({ ...task, depth: 0 }) };
  });
}

export async function createInvestigation(ownerId: string, input: InvestigationConfig) {
  const seed = catalog.get(input.seedId);
  if (!seed) return null;

  return prisma.$transaction(async (db) => {
    const job = await db.investigation.create({
      data: {
        ownerId,
        title: seed.name,
        targetEntityType: seed.type,
        targetEntityId: seed.id,
        engines: input.engines,
        maxDepth: input.depth,
        timeoutSeconds: input.timeoutSeconds,
        maxTasks: input.maxTasks,
        maxRequests: input.maxRequests,
        autonomyMode: input.mode,
      },
    });
    const budget = Math.min(input.maxTasks, input.maxRequests);
    await db.investigationTask.createMany({
      data: tasksFor(job.id, seed, 0, job.engines).slice(0, budget),
    });
    return db.investigation.update({
      where: { id: job.id },
      data: {
        state: validateStateTransition(job.state, "running"),
        startedAt: new Date(),
        activeSince: new Date(),
      },
    });
  });
}

export async function controlInvestigation(
  id: string,
  ownerId: string,
  action: "pause" | "resume" | "cancel"
) {
  return prisma.$transaction(async (db) => {
    const job = await lockInvestigation(db, id);
    if (!job || job.ownerId !== ownerId) return null;
    const next = action === "pause" ? "paused" : action === "resume" ? "running" : "cancelled";
    if (job.state === next) return job;
    const state = validateStateTransition(job.state, next);

    if (next === "cancelled") {
      await db.investigationTask.updateMany({
        where: { investigationId: id, state: { in: ["pending", "running"] } },
        data: { state: "skipped", leaseUntil: null, leaseToken: null },
      });
    }

    return db.investigation.update({
      where: { id },
      data: {
        state,
        activeSince: next === "running" ? new Date() : null,
        activeMillis: elapsedActive(job),
        ...(next === "cancelled" && { finishedAt: new Date() }),
      },
    });
  });
}

async function executeTask(
  task: {
    id: string;
    investigationId: string;
    engineName: string;
    targetEntityId: string;
    targetEntityType: string;
    depth: number;
  },
  timeoutMs: number
) {
  const adapter = demoAdapters.get(task.engineName as DemoEngine);
  if (!adapter) throw new Error("Unknown demo research engine");

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const result = await Promise.race([
      adapter.execute(
        { ...task, input: {} },
        { investigationId: task.investigationId, depth: task.depth, timeoutMs }
      ),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("Adapter timed out")), timeoutMs);
      }),
    ]);
    SourceResultSchema.parse(result);
    return result;
  } finally {
    clearTimeout(timer);
  }
}

async function advanceInvestigation(id: string): Promise<boolean> {
  return prisma.$transaction(async (db) => {
    const job = await lockInvestigation(db, id);
    if (!job || job.state !== "running") return false;
    const seed = catalog.get(job.targetEntityId);
    const budget = Math.min(job.maxTasks, job.maxRequests);
    const timeLeft = job.timeoutSeconds * 1000 - elapsedActive(job);
    const task = await db.investigationTask.findFirst({
      where: { investigationId: id, state: "pending" },
      orderBy: [{ depth: "asc" }, { engineName: "asc" }, { targetEntityId: "asc" }],
    });

    if (!seed || timeLeft <= 0 || !task) {
      await db.investigationTask.updateMany({
        where: { investigationId: id, state: "pending" },
        data: { state: "skipped" },
      });
      const state =
        !seed || (!job.completedTasks && (timeLeft <= 0 || job.failedTasks > 0))
          ? "failed"
          : "completed";
      await db.investigation.update({
        where: { id },
        data: {
          state: validateStateTransition(job.state, state),
          finishedAt: new Date(),
          activeSince: null,
          activeMillis: elapsedActive(job),
        },
      });
      return false;
    }

    await db.investigationTask.update({ where: { id: task.id }, data: { state: "running" } });
    const started = Date.now();
    const result = await executeTask(task, Math.min(timeLeft, 2000)).catch((error: unknown) => ({
      outcome: "temporarily_unavailable" as const,
      data: [],
      errorMessage: error instanceof Error ? error.message : "Adapter failed",
    }));
    const failed = [
      "temporarily_unavailable",
      "rate_limited",
      "auth_required",
      "unsupported",
    ].includes(result.outcome);
    const depth = task.depth + 1;
    const candidates: ReturnType<typeof tasksFor> = [];

    if (depth <= job.maxDepth) {
      for (const claimId of result.data) {
        const claim = claims.get(claimId);
        if (!claim) continue;
        const targetId = claim.from === task.targetEntityId ? claim.to : claim.from;
        const target = catalog.get(targetId);
        if (!target) continue;
        const score = scoreDemoDiscovery(seed, target, depth, claim.confidence, rankingConfig);
        if (!score.passesConfidenceGate) continue;
        const { evidenceConfidence, ...metrics } = score.metrics;
        await db.finding.createMany({
          data: [
            {
              investigationId: id,
              relationshipId: claim.id,
              discoveredEntityId: target.id,
              discoveredArtistId: target.type === "Artist" ? target.id : undefined,
              discoveredReleaseId: target.type === "Release" ? target.id : undefined,
              depth,
              engineName: task.engineName,
              discoveryScore: score.score,
              ...metrics,
              gatingConfidence: evidenceConfidence,
              summaryText: claim.snippet,
            },
          ],
          skipDuplicates: true,
        });
        if (depth < job.maxDepth && target.id !== seed.id)
          candidates.push(...tasksFor(id, target, depth, job.engines));
      }
    }

    const planned = await db.investigationTask.findMany({
      where: { investigationId: id },
      select: { dedupKey: true },
    });
    const known = new Set(planned.map(({ dedupKey }) => dedupKey));
    const fresh = candidates
      .filter(({ dedupKey }) => {
        if (known.has(dedupKey)) return false;
        known.add(dedupKey);
        return true;
      })
      .slice(0, budget - planned.length);
    if (fresh.length) await db.investigationTask.createMany({ data: fresh });

    await db.investigationTask.update({
      where: { id: task.id },
      data: {
        state: failed ? "failed" : "completed",
        outcome: result.outcome,
        errorMessage: result.errorMessage,
        executionTimeMs: Date.now() - started,
      },
    });
    const pending = await db.investigationTask.findFirst({
      where: { investigationId: id, state: "pending" },
      orderBy: { depth: "asc" },
      select: { depth: true },
    });
    const approval =
      pending && pending.depth > task.depth && job.autonomyMode === "semi_autonomous";
    await db.investigation.update({
      where: { id },
      data: {
        ...(failed ? { failedTasks: { increment: 1 } } : { completedTasks: { increment: 1 } }),
        ...(approval && {
          state: validateStateTransition(job.state, "awaiting_approval"),
          activeSince: null,
          activeMillis: elapsedActive(job),
        }),
      },
    });
    return !approval;
  });
}

const active = new Set<string>();

export async function runInvestigation(id: string) {
  if (active.has(id)) return;
  active.add(id);
  try {
    const job = await prisma.investigation.findUnique({
      where: { id },
      select: { dataOrigin: true },
    });
    const advance = job?.dataOrigin === "real" ? advanceRealInvestigation : advanceInvestigation;
    while (await advance(id)) {
      await new Promise((resolve) => setTimeout(resolve, job?.dataOrigin === "real" ? 350 : 140));
    }
  } finally {
    active.delete(id);
  }
}

export async function resumeRunningInvestigations() {
  const jobs = await prisma.investigation.findMany({
    where: { state: "running" },
    select: { id: true },
  });
  await Promise.all(jobs.map(({ id }) => runInvestigation(id)));
}

function includedRelationship(ownerId: string) {
  return {
    fromCatalogNode: true,
    toCatalogNode: true,
    relationshipEvidence: {
      orderBy: { evidenceId: "asc" },
      include: { evidence: { include: { source: true } } },
    },
    reviews: {
      where: { OR: [{ reviewerType: "system" }, { reviewerType: "user", userId: ownerId }] },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: {
        id: true,
        reviewerType: true,
        action: true,
        confidence: true,
        note: true,
        createdAt: true,
      },
    },
  } satisfies Prisma.RelationshipInclude;
}

export async function getInvestigation(ownerId: string, id: string) {
  const job = await prisma.investigation.findFirst({
    where: { id, ownerId },
    select: {
      id: true,
      title: true,
      dataOrigin: true,
      targetEntityId: true,
      targetEntityType: true,
      state: true,
      updatedAt: true,
      maxTasks: true,
      maxRequests: true,
      maxDepth: true,
      timeoutSeconds: true,
      autonomyMode: true,
      completedTasks: true,
      failedTasks: true,
      tasks: {
        orderBy: [{ depth: "asc" }, { engineName: "asc" }],
        select: {
          id: true,
          engineName: true,
          targetEntityId: true,
          depth: true,
          state: true,
          outcome: true,
          errorMessage: true,
          leaseUntil: true,
        },
      },
      findings: {
        orderBy: [{ discoveryScore: "desc" }, { relationshipId: "asc" }],
        include: {
          relationship: { include: includedRelationship(ownerId) },
        },
      },
    },
  });
  if (!job) return null;
  const targetCatalog =
    job.dataOrigin === "real"
      ? await prisma.catalogNode.findUnique({
          where: { id: job.targetEntityId },
          select: {
            id: true,
            kind: true,
            name: true,
            sourceName: true,
            sourceUrl: true,
          },
        })
      : null;
  const view = { ...job, targetCatalog };
  return JSON.parse(JSON.stringify(view)) as Serialized<typeof view>;
}

type Serialized<T> = T extends Date
  ? string
  : T extends object
    ? { [K in keyof T]: Serialized<T[K]> }
    : T;
export type InvestigationView = NonNullable<Awaited<ReturnType<typeof getInvestigation>>>;

export async function recentInvestigations(ownerId: string) {
  return prisma.investigation.findMany({
    where: { ownerId },
    orderBy: { createdAt: "desc" },
    take: 12,
    select: { id: true, title: true, state: true, completedTasks: true, dataOrigin: true },
  });
}

const activeExcavationStates = ["queued", "running", "paused", "awaiting_approval"] as const;
const visibleFinding = {
  relationship: { is: { isRevoked: false } },
} satisfies Prisma.FindingWhereInput;
const excavationSummary = {
  id: true,
  title: true,
  state: true,
  dataOrigin: true,
  createdAt: true,
  finishedAt: true,
  _count: { select: { findings: { where: visibleFinding } } },
  findings: {
    where: visibleFinding,
    orderBy: [{ discoveryScore: "desc" }, { id: "asc" }],
    take: 2,
    select: { id: true, summaryText: true, relationshipId: true },
  },
} satisfies Prisma.InvestigationSelect;

export type ExcavationSummary = Prisma.InvestigationGetPayload<{
  select: typeof excavationSummary;
}>;

export async function excavationWorkspace(ownerId: string, historyPage: number) {
  const pageSize = 8;
  const orderBy = [
    { createdAt: "desc" },
    { id: "desc" },
  ] satisfies Prisma.InvestigationOrderByWithRelationInput[];
  const [active, past] = await Promise.all([
    prisma.investigation.findMany({
      where: { ownerId, state: { in: [...activeExcavationStates] } },
      orderBy,
      select: excavationSummary,
    }),
    prisma.investigation.findMany({
      where: { ownerId, state: { notIn: [...activeExcavationStates] } },
      orderBy,
      skip: (historyPage - 1) * pageSize,
      take: pageSize + 1,
      select: excavationSummary,
    }),
  ]);
  return { active, past: past.slice(0, pageSize), hasOlder: past.length > pageSize };
}

export { includedRelationship };
