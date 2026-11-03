import { describe, expect, it } from "vitest";
import { WORKER_NAME } from "../index.js";

describe("Excavation Worker Scaffold", () => {
  it("exports worker identifier", () => {
    expect(WORKER_NAME).toBe("excavation-worker");
  });
});
