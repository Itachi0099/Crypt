import { describe, expect, it } from "vitest";
import { WORKER_NAME } from "../index.js";

describe("Archives Worker Scaffold", () => {
  it("exports worker identifier", () => {
    expect(WORKER_NAME).toBe("archives-worker");
  });
});
