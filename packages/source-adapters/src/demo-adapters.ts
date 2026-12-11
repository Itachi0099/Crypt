import type { AdapterOutcome } from "@crypt/domain";
import type { SourceAdapter } from "./contracts.js";
import {
  DEMO_ENGINES,
  demoClaims,
  demoEntities,
  demoEvidenceUrl,
  type DemoEngine,
} from "./demo-catalog.js";

export interface DemoAdapterInput {
  outcome?: AdapterOutcome;
}

const timestamp = "2025-01-01T00:00:00.000Z";

export function createDemoAdapter(engine: DemoEngine): SourceAdapter<DemoAdapterInput, string[]> {
  return {
    id: engine,
    name: `Demo ${engine} Hunter`,
    supportedEntityTypes: ["Artist", "Alias", "Release", "Label"],
    async execute(task) {
      const claims = demoClaims.filter(
        (claim) =>
          claim.engines.includes(engine) &&
          (claim.from === task.targetEntityId || claim.to === task.targetEntityId)
      );
      const target = demoEntities.find((entity) => entity.id === task.targetEntityId);
      const outcome =
        target?.type === task.targetEntityType
          ? (task.input.outcome ?? (claims.length ? "success" : "no_results"))
          : "unsupported";
      const results = outcome === "success" || outcome === "partial" ? claims : [];
      return {
        source: `Demo ${engine} Hunter`,
        sourceUrl: demoEvidenceUrl(results[0]?.id ?? "catalog"),
        entityType: task.targetEntityType,
        outcome,
        data: results.map((claim) => claim.id),
        observedAt: timestamp,
        retrievedAt: timestamp,
        confidence: Math.max(0, ...results.map((claim) => claim.confidence)),
        evidenceType: results[0]?.evidenceType ?? "indexed",
      };
    },
  };
}

export const demoAdapters = new Map(
  DEMO_ENGINES.map((engine) => [engine, createDemoAdapter(engine)])
);
