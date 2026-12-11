type Score = {
  discoveryScore: number;
  soundSimilarity: number;
  identityUniqueness: number;
  obscurity: number;
  archiveSignificance: number;
  connectionRelevance: number;
  gatingConfidence: number;
  similarityBasis?: string | null;
};

export function ScoreBreakdown({ score }: { score: Score }) {
  if (score.similarityBasis) {
    const labels: Record<string, string> = {
      audio: "Audio similarity",
      tags: "Shared catalog tags",
      label: "Shared label",
      credits: "Connected credits",
      catalog: "Catalog relationship",
      platform: "Cross-platform evidence",
      discogs: "Label discovery score",
    };
    const label = labels[score.similarityBasis] ?? "Recorded relationship";
    return (
      <dl className="space-y-1 text-sm">
        <div className="flex justify-between gap-3">
          <dt>{label}</dt>
          {!["catalog", "platform"].includes(score.similarityBasis) && (
            <dd>{score.discoveryScore.toFixed(0)}/100</dd>
          )}
        </div>
        <div className="flex justify-between gap-3">
          <dt className="muted">Evidence confidence</dt>
          <dd>{score.gatingConfidence}%</dd>
        </div>
      </dl>
    );
  }
  const metrics = [
    ["Sound similarity (catalog tags)", score.soundSimilarity],
    ["Identity uniqueness", score.identityUniqueness],
    ["Obscurity", score.obscurity],
    ["Archive significance", score.archiveSignificance],
    ["Connection relevance", score.connectionRelevance],
  ] as const;
  return (
    <div className="space-y-2">
      <p>
        <strong>Discovery score {score.discoveryScore.toFixed(1)}</strong>{" "}
        <span className="muted">/ 100</span>
      </p>
      <dl className="grid gap-1 text-sm">
        {metrics.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3">
            <dt className="muted">{label}</dt>
            <dd>{Math.round(value)}</dd>
          </div>
        ))}
        <div className="mt-1 flex justify-between gap-3 border-t border-zinc-800 pt-2">
          <dt className="muted">Evidence confidence</dt>
          <dd>{score.gatingConfidence}%</dd>
        </div>
      </dl>
    </div>
  );
}
