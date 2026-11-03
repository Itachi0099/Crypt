import { describe, expect, it } from "vitest";
import { calculateDiscoveryScore } from "../calculator.js";
import { DefaultRankingConfig, RankingWeightsSchema } from "../types.js";

describe("Ranking Score Calculator", () => {
  it("enforces that weights must sum to 1.0", () => {
    expect(() =>
      RankingWeightsSchema.parse({
        ws: 0.5,
        wi: 0.5,
        wo: 0.5,
        wa: 0,
        wc: 0,
      })
    ).toThrowError(/must sum exactly to 1.0/);

    expect(
      RankingWeightsSchema.parse({
        ws: 0.2,
        wi: 0.2,
        wo: 0.3,
        wa: 0.15,
        wc: 0.15,
      })
    ).toBeDefined();
  });

  it("calculates S accurately with default weights", () => {
    const metrics = {
      soundSimilarity: 80,
      identityUniqueness: 90,
      obscurity: 100,
      archiveSignificance: 70,
      connectionRelevance: 60,
      evidenceConfidence: 85,
    };

    // Expected: 0.2*80 + 0.2*90 + 0.3*100 + 0.15*70 + 0.15*60
    // = 16 + 18 + 30 + 10.5 + 9 = 83.5
    const result = calculateDiscoveryScore(metrics);
    expect(result.score).toBe(83.5);
    expect(result.passesConfidenceGate).toBe(true);
  });

  it("blocks findings when evidence confidence is below the gate threshold", () => {
    const metrics = {
      soundSimilarity: 100,
      identityUniqueness: 100,
      obscurity: 100,
      archiveSignificance: 100,
      connectionRelevance: 100,
      evidenceConfidence: 45, // below gate of 50
    };

    const result = calculateDiscoveryScore(metrics, DefaultRankingConfig);
    expect(result.score).toBe(100);
    expect(result.passesConfidenceGate).toBe(false);
  });

  it("evidence confidence never affects score S additively", () => {
    const lowCe = {
      soundSimilarity: 50,
      identityUniqueness: 50,
      obscurity: 50,
      archiveSignificance: 50,
      connectionRelevance: 50,
      evidenceConfidence: 55,
    };

    const highCe = {
      ...lowCe,
      evidenceConfidence: 100,
    };

    expect(calculateDiscoveryScore(lowCe).score).toBe(calculateDiscoveryScore(highCe).score);
  });
});
