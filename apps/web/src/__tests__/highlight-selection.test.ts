import { expect, it } from "vitest";
import { chooseHighlight } from "../lib/highlight-selection";

it("finds a full highlight in a representative active passage after a quiet intro", () => {
  const sampleRate = 1000;
  const sample = new Float32Array(sampleRate * 65);
  for (let i = sampleRate * 28; i < sampleRate * 52; i++) {
    const pulse = Math.floor(i / 250) % 2 === 0 ? 0.35 : 0.18;
    sample[i] = Math.sin(i * 0.7) * pulse;
  }
  const clip = chooseHighlight(sample, sampleRate);
  expect(clip?.duration).toBe(15);
  expect(clip?.start).toBeGreaterThanOrEqual(28);
  expect((clip?.start ?? 0) + 15).toBeLessThanOrEqual(52);
});

it("keeps short recordings within their available duration", () => {
  const sampleRate = 1000;
  const sample = Float32Array.from({ length: sampleRate * 12 }, (_, i) => Math.sin(i) * 0.1);
  expect(chooseHighlight(sample, sampleRate)).toEqual({ start: 0, duration: 12 });
});

it("rejects silent recordings or recordings shorter than ten seconds", () => {
  expect(chooseHighlight(new Float32Array(15000), 1000)).toBeUndefined();
  expect(chooseHighlight(new Float32Array(9900).fill(0.12), 1000)).toBeUndefined();
});
