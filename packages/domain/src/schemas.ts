import { z } from "zod";
import {
  AdapterOutcomeEnum,
  AssertionStatusEnum,
  AutonomyModeEnum,
  AvailabilityStateEnum,
  DataOriginEnum,
  EvidenceTypeEnum,
  InvestigationStateEnum,
  ReviewActionEnum,
  ReviewerTypeEnum,
  TaskStateEnum,
} from "./enums.js";

export const ArtistSchema = z.object({
  id: z.string().uuid(),
  dataOrigin: DataOriginEnum.default("demo"),
  rawName: z.string().min(1),
  nfcName: z.string().min(1),
  caseFoldedKey: z.string().min(1),
  skeletonKey: z.string().min(1),
  bio: z.string().nullable().optional(),
  country: z.string().nullable().optional(),
  foundedYear: z.number().int().nullable().optional(),
  createdAt: z.date().default(() => new Date()),
  updatedAt: z.date().default(() => new Date()),
});

export type Artist = z.infer<typeof ArtistSchema>;

export const RelationshipSchema = z.object({
  id: z.string().uuid(),
  dataOrigin: DataOriginEnum.default("demo"),
  fromArtistId: z.string().uuid().nullable().optional(),
  fromReleaseId: z.string().uuid().nullable().optional(),
  fromLabelId: z.string().uuid().nullable().optional(),
  toArtistId: z.string().uuid().nullable().optional(),
  toReleaseId: z.string().uuid().nullable().optional(),
  toLabelId: z.string().uuid().nullable().optional(),
  relationshipType: z.string().min(1),
  assertionStatus: AssertionStatusEnum,
  confidence: z.number().int().min(0).max(100),
  isReversible: z.boolean().default(true),
  isRevoked: z.boolean().default(false),
  createdAt: z.date().default(() => new Date()),
  updatedAt: z.date().default(() => new Date()),
});

export type Relationship = z.infer<typeof RelationshipSchema>;

export const RelationshipReviewSchema = z.object({
  id: z.string().uuid(),
  relationshipId: z.string().uuid(),
  dataOrigin: DataOriginEnum.default("demo"),
  reviewerType: ReviewerTypeEnum,
  userId: z.string().nullable().optional(),
  action: ReviewActionEnum,
  confidence: z.number().int().min(0).max(100),
  note: z.string().nullable().optional(),
  createdAt: z.date().default(() => new Date()),
});

export type RelationshipReview = z.infer<typeof RelationshipReviewSchema>;

export const EvidenceSchema = z.object({
  id: z.string().uuid(),
  sourceId: z.string().uuid(),
  dataOrigin: DataOriginEnum.default("demo"),
  evidenceType: EvidenceTypeEnum,
  sourceUri: z.string().url(),
  rawSnippet: z.string().nullable().optional(),
  confidence: z.number().int().min(0).max(100),
  observedAt: z.date().default(() => new Date()),
  retrievedAt: z.date().default(() => new Date()),
});

export type Evidence = z.infer<typeof EvidenceSchema>;

export const InvestigationSchema = z.object({
  id: z.string().uuid(),
  dataOrigin: DataOriginEnum.default("demo"),
  title: z.string().min(1),
  state: InvestigationStateEnum.default("queued"),
  autonomyMode: AutonomyModeEnum.default("fully_autonomous"),
  targetEntityType: z.string().min(1),
  targetEntityId: z.string().min(1),
  maxDepth: z.number().int().min(0).max(5).default(2),
  maxTasks: z.number().int().positive().default(50),
  timeoutSeconds: z.number().int().positive().default(60),
  maxRequests: z.number().int().positive().default(100),
  completedTasks: z.number().int().nonnegative().default(0),
  failedTasks: z.number().int().nonnegative().default(0),
  startedAt: z.date().nullable().optional(),
  finishedAt: z.date().nullable().optional(),
  createdAt: z.date().default(() => new Date()),
  updatedAt: z.date().default(() => new Date()),
});

export type Investigation = z.infer<typeof InvestigationSchema>;

export const InvestigationTaskSchema = z.object({
  id: z.string().uuid(),
  investigationId: z.string().uuid(),
  dataOrigin: DataOriginEnum.default("demo"),
  dedupKey: z.string().length(64),
  engineName: z.string().min(1),
  targetEntityType: z.string().min(1),
  targetEntityId: z.string().min(1),
  depth: z.number().int().min(0).max(5),
  state: TaskStateEnum.default("pending"),
  outcome: AdapterOutcomeEnum.nullable().optional(),
  errorMessage: z.string().nullable().optional(),
  executionTimeMs: z.number().int().nonnegative().nullable().optional(),
  createdAt: z.date().default(() => new Date()),
  updatedAt: z.date().default(() => new Date()),
});

export type InvestigationTask = z.infer<typeof InvestigationTaskSchema>;

export const AvailabilitySnapshotSchema = z.object({
  id: z.string().uuid(),
  releaseId: z.string().uuid(),
  dataOrigin: DataOriginEnum.default("demo"),
  state: AvailabilityStateEnum,
  platformUri: z.string().url(),
  snapshotDate: z.date().default(() => new Date()),
  details: z.string().nullable().optional(),
});

export type AvailabilitySnapshot = z.infer<typeof AvailabilitySnapshotSchema>;
