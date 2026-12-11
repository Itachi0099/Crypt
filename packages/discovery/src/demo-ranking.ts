import { toSkeletonKey } from "@crypt/core";
import { calculateDiscoveryScore, type RankingConfig } from "@crypt/ranking";
import { demoEntities, type DemoEntity } from "@crypt/source-adapters";

const skeletonCounts = new Map<string, number>();
for (const entity of demoEntities.filter(({ type }) => type === "Artist" || type === "Alias")) {
  const key = toSkeletonKey(entity.name);
  skeletonCounts.set(key, (skeletonCounts.get(key) ?? 0) + 1);
}

export function scoreDemoDiscovery(
  seed: DemoEntity,
  target: DemoEntity,
  depth: number,
  evidenceConfidence: number,
  config?: RankingConfig
) {
  const seedTags = new Set(seed.tags);
  const distinctTags = new Set([...seed.tags, ...target.tags]).size;
  const sharedTags = target.tags.filter((tag) => seedTags.has(tag)).length;
  const collisions = skeletonCounts.get(toSkeletonKey(target.name)) ?? 1;
  const archiveSignificance =
    target.availability === "historically_archived"
      ? 100
      : target.availability === "deleted" || target.availability === "unavailable"
        ? 75
        : 0;

  return calculateDiscoveryScore(
    {
      soundSimilarity: distinctTags ? (100 * sharedTags) / distinctTags : 0,
      identityUniqueness: 100 / collisions,
      obscurity: 100 * (1 - Math.log10(1 + target.listeners) / 5),
      archiveSignificance,
      connectionRelevance: 100 / depth,
      evidenceConfidence,
    },
    config
  );
}
