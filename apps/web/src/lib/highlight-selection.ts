export const highlightSeconds = 15;
export const highlightScanSeconds = 150;

/** Favors sustained, rhythmically active passages above the recording's own quiet floor. */
export function chooseHighlight(samples: Float32Array, sampleRate: number) {
  const frameLength = Math.max(1, Math.round(sampleRate / 5));
  const total = Math.floor(samples.length / frameLength);
  const secondsPerFrame = frameLength / sampleRate;
  const width = Math.min(total, Math.floor(highlightSeconds / secondsPerFrame + 1e-6));
  if (width * secondsPerFrame < 10) return undefined;

  const levels: number[] = [];
  const clipping: number[] = [];
  for (let frame = 0; frame < total; frame++) {
    let squared = 0;
    let peaked = 0;
    for (let i = frame * frameLength; i < (frame + 1) * frameLength; i++) {
      const level = samples[i]!;
      squared += level * level;
      if (Math.abs(level) >= 0.98) peaked++;
    }
    levels.push(Math.sqrt(squared / frameLength));
    clipping.push(peaked / frameLength);
  }
  const sorted = [...levels].sort((a, b) => a - b);
  const loud = sorted[Math.floor((sorted.length - 1) * 0.9)]!;
  if (loud < 0.0005) return undefined;

  const floor = Math.max(loud * 0.18, 0.00035);
  const strength = levels.map((value) => Math.min(1, value / loud));
  const attacks = strength.map((value, index) =>
    Math.max(0, value - (strength[index - 1] ?? value) - 0.08)
  );
  let bestStart = 0;
  let bestScore = -Infinity;
  for (let start = 0; start + width <= total; start++) {
    let energy = 0;
    let activity = 0;
    let transients = 0;
    let peakPenalty = 0;
    for (let frame = start; frame < start + width; frame++) {
      energy += strength[frame]!;
      activity += Number(levels[frame]! >= floor);
      transients += attacks[frame]!;
      peakPenalty += clipping[frame]!;
    }
    const quietEdges = 1 - (strength[start]! + strength[start + width - 1]!) / 2;
    const intro = Math.max(0, 1 - (start * secondsPerFrame) / 6);
    const score =
      (0.45 * energy + 0.48 * activity + 0.7 * transients - 0.3 * peakPenalty) / width -
      0.05 * quietEdges -
      0.045 * intro;
    if (score > bestScore) {
      bestScore = score;
      bestStart = start;
    }
  }

  return {
    start: Math.round(bestStart * secondsPerFrame * 1000) / 1000,
    duration: Math.round(width * secondsPerFrame * 1000) / 1000,
  };
}
