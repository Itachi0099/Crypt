import { describe, expect, it } from "vitest";
import { WORKER_NAME } from "../index.js";

describe("Identity Worker Scaffold", () => {
  it("exports worker identifier", () => {
    expect(WORKER_NAME).toBe("identity-worker");
  });
});
