import { demoEntities } from "@crypt/source-adapters";
import { describe, expect, it } from "vitest";
import { searchDemoCatalog } from "../catalog-search.js";
import { scoreDemoDiscovery } from "../demo-ranking.js";

describe("demo discovery", () => {
  it("ranks a true artist-name match ahead of a separate confusable artist", () => {
    expect(
      searchDemoCatalog("Silt Tone").map(({ entity, confusable }) => [entity.id, confusable])
    ).toEqual([
      ["silt-tone", false],
      ["silt-tone-lookalike", true],
    ]);
    expect(searchDemoCatalog("neo tokyo")[0]?.entity.name).toBe("ＮＥＯ ＴＯＫＹＯ");
    expect(searchDemoCatalog("⣾⣽⣻⢿")[0]?.entity.id).toBe("braille");
  });

  it("derives scores from catalog signals and excludes weak evidence", () => {
    const seed = demoEntities.find(({ id }) => id === "braille")!;
    const target = demoEntities.find(({ id }) => id === "relay")!;
    const near = scoreDemoDiscovery(seed, target, 1, 90);
    const far = scoreDemoDiscovery(seed, target, 2, 90);
    expect(near.metrics.soundSimilarity).toBe(100);
    expect(near.metrics.archiveSignificance).toBe(100);
    expect(near.score).toBeGreaterThan(far.score);
    expect(scoreDemoDiscovery(seed, target, 1, 22)).toMatchObject({
      score: near.score,
      passesConfidenceGate: false,
    });
  });
});
