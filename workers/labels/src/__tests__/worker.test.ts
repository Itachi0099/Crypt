import { describe, expect, it } from "vitest";
import { WORKER_NAME } from "../index.js";

describe("Labels Worker Scaffold", () => {
  it("exports worker identifier", () => {
    expect(WORKER_NAME).toBe("labels-worker");
  });
});
