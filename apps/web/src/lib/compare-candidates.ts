// Bound simultaneous Archive downloads and browser decodes while leaving room
// below the shared proxy's per-instance limit of three requests.
const candidateConcurrency = 2;

/** Keep download/decode work bounded, without letting one failed file stop the batch. */
export async function compareCandidates<T, R>(
  candidates: readonly T[],
  signal: AbortSignal,
  compare: (candidate: T) => Promise<R>,
  onSettled: (candidate: T, result: PromiseSettledResult<R>) => void
) {
  let next = 0;
  async function worker() {
    while (!signal.aborted && next < candidates.length) {
      const candidate = candidates[next++]!;
      let result: PromiseSettledResult<R>;
      try {
        result = { status: "fulfilled", value: await compare(candidate) };
      } catch (reason) {
        result = { status: "rejected", reason };
      }
      if (!signal.aborted) onSettled(candidate, result);
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(candidateConcurrency, candidates.length) }, () => worker())
  );
}

export function comparisonStatus(succeeded: number, total: number) {
  if (!total) return "Analysis complete.";
  const count = `${succeeded} of ${total}`;
  if (!succeeded) return `Reference analyzed. Comparison failed: ${count} candidates scored.`;
  if (succeeded < total) return `Comparison partly complete: ${count} candidates scored.`;
  return `Comparison complete: ${count} candidates scored.`;
}
