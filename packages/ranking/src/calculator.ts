import {
  CalculatedDiscoveryScore,
  DefaultRankingConfig,
  RankingConfig,
  RawDiscoveryMetrics,
} from "./types.js";

/**
 * Calculates normalized discovery score S = wsSs + wiSi + woSo + waSa + wcSc
 * and applies the evidence confidence gate.
 */
export function calculateDiscoveryScore(
  metrics: RawDiscoveryMetrics,
  config: RankingConfig = DefaultRankingConfig
): CalculatedDiscoveryScore {
  const clamp = (val: number) => Math.max(0, Math.min(100, val));

  const ss = clamp(metrics.soundSimilarity);
  const si = clamp(metrics.identityUniqueness);
  const so = clamp(metrics.obscurity);
  const sa = clamp(metrics.archiveSignificance);
  const sc = clamp(metrics.connectionRelevance);
  const ce = clamp(metrics.evidenceConfidence);

  const { ws, wi, wo, wa, wc } = config.weights;
  const rawS = ws * ss + wi * si + wo * so + wa * sa + wc * sc;
  const roundedS = Math.round(rawS * 100) / 100;

  const passesConfidenceGate = ce >= config.minEvidenceConfidenceGate;

  return {
    score: roundedS,
    metrics: {
      soundSimilarity: ss,
      identityUniqueness: si,
      obscurity: so,
      archiveSignificance: sa,
      connectionRelevance: sc,
      evidenceConfidence: ce,
    },
    passesConfidenceGate,
    weights: config.weights,
  };
}
