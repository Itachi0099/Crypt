import { describe, expect, it } from "vitest";
import { analyzeAudio, compareAudio } from "../audio.js";

const rate = 11025;

function tone(frequency: number, seconds = 8, tempo?: number) {
  return Float32Array.from({ length: seconds * rate }, (_, sample) => {
    const time = sample / rate;
    const envelope = tempo ? Math.exp(-(((time * tempo) / 60) % 1) * 8) : 1;
    return envelope * 0.3 * Math.sin(2 * Math.PI * frequency * time);
  });
}

describe("recording similarity", () => {
  it("ranks nearby frequency profiles above different spectral profiles", () => {
    const reference = analyzeAudio(tone(180), rate);
    const similar = analyzeAudio(tone(185), rate);
    const bright = analyzeAudio(tone(4400), rate);
    expect(reference.centroidHz).toBeCloseTo(180, 0);
    expect(bright.centroidHz).toBeGreaterThan(4000);
    expect(compareAudio(reference, reference).score).toBe(100);
    expect(compareAudio(reference, similar).score).toBeGreaterThan(
      compareAudio(reference, bright).score
    );
    expect(reference.tempo).toBeNull();
  });

  it("estimates a periodic rhythmic pulse", () => {
    const features = analyzeAudio(tone(110, 15, 120), rate);
    expect(features.tempo).toBeGreaterThanOrEqual(117);
    expect(features.tempo).toBeLessThanOrEqual(123);
    expect(features.tempoConfidence).toBeGreaterThan(0.6);
  });

  it("rejects clips that are too short or silent", () => {
    expect(() => analyzeAudio(tone(100, 1), rate)).toThrow(/between 3 and 45/);
    expect(() => analyzeAudio(new Float32Array(rate * 5), rate)).toThrow(/audible material/);
  });
});
