import { z } from "zod";

export const RankingWeightsSchema = z
  .object({
    ws: z.number().min(0).max(1), // Sound similarity
    wi: z.number().min(0).max(1), // Identity uniqueness
    wo: z.number().min(0).max(1), // Obscurity
    wa: z.number().min(0).max(1), // Archive significance
    wc: z.number().min(0).max(1), // Connection relevance
  })
  .refine(
    (weights) => {
      const sum = weights.ws + weights.wi + weights.wo + weights.wa + weights.wc;
      return Math.abs(sum - 1.0) < 0.001;
    },
    { message: "Ranking weights must sum exactly to 1.0" }
  );

export type RankingWeights = z.infer<typeof RankingWeightsSchema>;

export const RankingConfigSchema = z.object({
  weights: RankingWeightsSchema,
  minEvidenceConfidenceGate: z.number().int().min(0).max(100).default(50),
});

export type RankingConfig = z.infer<typeof RankingConfigSchema>;

export const DefaultRankingConfig: RankingConfig = {
  weights: {
    ws: 0.2,
    wi: 0.2,
    wo: 0.3,
    wa: 0.15,
    wc: 0.15,
  },
  minEvidenceConfidenceGate: 50,
};

export interface RawDiscoveryMetrics {
  soundSimilarity: number; // Ss (0-100)
  identityUniqueness: number; // Si (0-100)
  obscurity: number; // So (0-100)
  archiveSignificance: number; // Sa (0-100)
  connectionRelevance: number; // Sc (0-100)
  evidenceConfidence: number; // Ce (0-100)
}

export interface CalculatedDiscoveryScore {
  score: number; // S (0-100)
  metrics: RawDiscoveryMetrics;
  passesConfidenceGate: boolean;
  weights: RankingWeights;
}
