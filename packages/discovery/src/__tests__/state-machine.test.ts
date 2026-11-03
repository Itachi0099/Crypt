import { describe, expect, it } from "vitest";
import {
  canTransition,
  InvalidStateTransitionError,
  validateStateTransition,
} from "../state-machine.js";

describe("Investigation State Machine Transitions", () => {
  it("allows valid transitions through running to completed", () => {
    expect(canTransition("queued", "running")).toBe(true);
    expect(canTransition("running", "paused")).toBe(true);
    expect(canTransition("paused", "running")).toBe(true);
    expect(canTransition("running", "awaiting_approval")).toBe(true);
    expect(canTransition("awaiting_approval", "running")).toBe(true);
    expect(canTransition("running", "completed")).toBe(true);
  });

  it("allows cancellation from non-terminal states", () => {
    expect(canTransition("queued", "cancelled")).toBe(true);
    expect(canTransition("running", "cancelled")).toBe(true);
    expect(canTransition("paused", "cancelled")).toBe(true);
    expect(canTransition("awaiting_approval", "cancelled")).toBe(true);
  });

  it("prevents transitions out of terminal states", () => {
    expect(canTransition("completed", "running")).toBe(false);
    expect(canTransition("failed", "running")).toBe(false);
    expect(canTransition("cancelled", "running")).toBe(false);
  });

  it("throws InvalidStateTransitionError on forbidden transition", () => {
    expect(() => validateStateTransition("completed", "running")).toThrow(
      InvalidStateTransitionError
    );
  });
});
