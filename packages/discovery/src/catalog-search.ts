import { toCaseFoldedKey, toSkeletonKey } from "@crypt/core";
import { demoEntities } from "@crypt/source-adapters";

const index = demoEntities.map((entity) => ({
  entity,
  folded: toCaseFoldedKey(entity.name),
  skeleton: toSkeletonKey(entity.name),
}));

export function searchDemoCatalog(query: string) {
  const folded = toCaseFoldedKey(query.trim());
  if (!folded) return [];
  const skeleton = toSkeletonKey(query.trim());

  return index
    .flatMap((entry) => {
      const { entity } = entry;
      const exact = entry.folded === folded;
      const confusable = !exact && entry.skeleton === skeleton;
      const match =
        entity.name === query
          ? 5
          : exact
            ? 4
            : confusable
              ? 3
              : entry.folded.startsWith(folded)
                ? 2
                : entry.folded.includes(folded)
                  ? 1
                  : 0;
      return match ? [{ entity, confusable, match }] : [];
    })
    .sort(
      (left, right) => right.match - left.match || left.entity.id.localeCompare(right.entity.id)
    )
    .slice(0, 20)
    .map(({ entity, confusable }) => ({ entity, confusable }));
}
