import { describe, expect, it } from "vitest";
import {
  AdapterOutcomeEnum,
  AssertionStatusEnum,
  AvailabilityStateEnum,
  DataOriginEnum,
  EvidenceTypeEnum,
  InvestigationStateEnum,
} from "../enums.js";

describe("Domain Enums Validation", () => {
  it("enforces DataOrigin enum values", () => {
    expect(DataOriginEnum.parse("demo")).toBe("demo");
    expect(DataOriginEnum.parse("real")).toBe("real");
    expect(() => DataOriginEnum.parse("fake")).toThrow();
  });

  it("distinguishes AvailabilityState from AdapterOutcome", () => {
    // AvailabilityState is external music preservation state
    expect(AvailabilityStateEnum.parse("not_found")).toBe("not_found");
    expect(AvailabilityStateEnum.parse("historically_archived")).toBe("historically_archived");
    expect(() => AvailabilityStateEnum.parse("rate_limited")).toThrow();

    // AdapterOutcome is adapter HTTP/execution outcome
    expect(AdapterOutcomeEnum.parse("rate_limited")).toBe("rate_limited");
    expect(AdapterOutcomeEnum.parse("temporarily_unavailable")).toBe("temporarily_unavailable");
    expect(() => AdapterOutcomeEnum.parse("historically_archived")).toThrow();
  });

  it("separates EvidenceType from AssertionStatus", () => {
    expect(EvidenceTypeEnum.parse("archived")).toBe("archived");
    expect(AssertionStatusEnum.parse("verified")).toBe("verified");
    expect(() => EvidenceTypeEnum.parse("verified")).toThrow();
  });

  it("validates all 7 states of InvestigationState", () => {
    const states = [
      "queued",
      "running",
      "paused",
      "awaiting_approval",
      "completed",
      "failed",
      "cancelled",
    ];
    for (const state of states) {
      expect(InvestigationStateEnum.parse(state)).toBe(state);
    }
  });
});
