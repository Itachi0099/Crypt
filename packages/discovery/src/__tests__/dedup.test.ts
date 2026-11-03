import { describe, expect, it } from "vitest";
import { generateTaskDedupKey } from "../dedup.js";

describe("Investigation Task Deduplication", () => {
  it("produces identical SHA-256 keys regardless of parameters object key order", () => {
    const key1 = generateTaskDedupKey({
      engineName: "MockIdentityHunter",
      targetEntityType: "Artist",
      targetEntityId: "artist-xyz",
      depth: 1,
      parameters: { beta: 2, alpha: 1 },
    });

    const key2 = generateTaskDedupKey({
      engineName: "MockIdentityHunter",
      targetEntityType: "Artist",
      targetEntityId: "artist-xyz",
      depth: 1,
      parameters: { alpha: 1, beta: 2 },
    });

    expect(key1).toBe(key2);
    expect(key1).toHaveLength(64);
  });

  it("produces distinct keys for different depths or engines", () => {
    const keyDepth0 = generateTaskDedupKey({
      engineName: "MockIdentityHunter",
      targetEntityType: "Artist",
      targetEntityId: "artist-xyz",
      depth: 0,
    });

    const keyDepth1 = generateTaskDedupKey({
      engineName: "MockIdentityHunter",
      targetEntityType: "Artist",
      targetEntityId: "artist-xyz",
      depth: 1,
    });

    expect(keyDepth0).not.toBe(keyDepth1);
  });
});
