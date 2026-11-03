import { z } from "zod";

export const DataOriginEnum = z.enum(["demo", "real"]);
export type DataOrigin = z.infer<typeof DataOriginEnum>;

export const EvidenceTypeEnum = z.enum(["direct", "indexed", "archived", "inferred"]);
export type EvidenceType = z.infer<typeof EvidenceTypeEnum>;

export const AssertionStatusEnum = z.enum(["verified", "probable", "similarity", "hypothesis"]);
export type AssertionStatus = z.infer<typeof AssertionStatusEnum>;

export const ReviewerTypeEnum = z.enum(["system", "user"]);
export type ReviewerType = z.infer<typeof ReviewerTypeEnum>;

export const ReviewActionEnum = z.enum([
  "created",
  "confirmed",
  "rejected",
  "confidence_updated",
  "revoked",
]);
export type ReviewAction = z.infer<typeof ReviewActionEnum>;

export const AvailabilityStateEnum = z.enum([
  "not_found",
  "not_indexed",
  "unavailable",
  "deleted",
  "historically_archived",
]);
export type AvailabilityState = z.infer<typeof AvailabilityStateEnum>;

export const AdapterOutcomeEnum = z.enum([
  "success",
  "partial",
  "no_results",
  "rate_limited",
  "auth_required",
  "temporarily_unavailable",
  "unsupported",
]);
export type AdapterOutcome = z.infer<typeof AdapterOutcomeEnum>;

export const InvestigationStateEnum = z.enum([
  "queued",
  "running",
  "paused",
  "awaiting_approval",
  "completed",
  "failed",
  "cancelled",
]);
export type InvestigationState = z.infer<typeof InvestigationStateEnum>;

export const AutonomyModeEnum = z.enum(["fully_autonomous", "semi_autonomous"]);
export type AutonomyMode = z.infer<typeof AutonomyModeEnum>;

export const TaskStateEnum = z.enum(["pending", "running", "completed", "failed", "skipped"]);
export type TaskState = z.infer<typeof TaskStateEnum>;
