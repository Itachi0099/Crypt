import { describe, expect, it, vi } from "vitest";
import { compareCandidates, comparisonStatus } from "../lib/compare-candidates";

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

describe("bounded audio comparison", () => {
  it("starts two candidates, reports each result, and continues after a failure", async () => {
    const tracks = [deferred<number>(), deferred<number>(), deferred<number>()];
    const analyze = vi.fn((index: number) => tracks[index]!.promise);
    const publish = vi.fn();
    const run = compareCandidates([0, 1, 2], new AbortController().signal, analyze, publish);
    expect(analyze.mock.calls).toEqual([[0], [1]]);
    tracks[1]!.reject(new Error("Recording unavailable"));
    await vi.waitFor(() => expect(analyze.mock.calls).toEqual([[0], [1], [2]]));
    expect(publish).toHaveBeenCalledWith(1, expect.objectContaining({ status: "rejected" }));
    tracks[0]!.resolve(42);
    tracks[2]!.resolve(33);
    await run;
    expect(publish).toHaveBeenCalledWith(0, { status: "fulfilled", value: 42 });
    expect(publish).toHaveBeenCalledWith(2, { status: "fulfilled", value: 33 });
  });

  it("does not launch or publish further work after stopping", async () => {
    const controller = new AbortController();
    const first = deferred<number>();
    const second = deferred<number>();
    const analyze = vi.fn((index: number) => (index === 0 ? first.promise : second.promise));
    const publish = vi.fn();
    const run = compareCandidates([0, 1, 2], controller.signal, analyze, publish);
    controller.abort();
    first.resolve(42);
    second.reject(new Error("Stopped"));
    await run;
    expect(analyze.mock.calls).toEqual([[0], [1]]);
    expect(publish).not.toHaveBeenCalled();
  });

  it("distinguishes reference-only, failed, partial, and complete comparisons", () => {
    expect(comparisonStatus(0, 0)).toBe("Analysis complete.");
    expect(comparisonStatus(0, 2)).toContain("Comparison failed: 0 of 2");
    expect(comparisonStatus(1, 2)).toContain("partly complete: 1 of 2");
    expect(comparisonStatus(2, 2)).toBe("Comparison complete: 2 of 2 candidates scored.");
  });
});
