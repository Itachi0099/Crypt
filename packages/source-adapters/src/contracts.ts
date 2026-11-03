import { z } from "zod";
import { AdapterOutcomeEnum, EvidenceTypeEnum } from "@crypt/domain";

export const SourceResultSchema = z.object({
  source: z.string().min(1),
  sourceUrl: z.string().url(),
  entityType: z.string().min(1),
  outcome: AdapterOutcomeEnum,
  data: z.unknown(),
  observedAt: z.string().datetime(),
  retrievedAt: z.string().datetime(),
  confidence: z.number().int().min(0).max(100),
  evidenceType: EvidenceTypeEnum,
  errorMessage: z.string().optional(),
});

export type SourceResult<T = unknown> = Omit<z.infer<typeof SourceResultSchema>, "data"> & {
  data: T;
};

export interface AdapterExecutionContext {
  investigationId: string;
  depth: number;
  timeoutMs: number;
}

export interface ResearchTask<TInput = unknown> {
  id: string;
  engineName: string;
  targetEntityType: string;
  targetEntityId: string;
  depth: number;
  input: TInput;
}

export interface SourceAdapter<TInput = unknown, TOutput = unknown> {
  readonly id: string;
  readonly name: string;
  readonly supportedEntityTypes: readonly string[];

  execute(
    task: ResearchTask<TInput>,
    context: AdapterExecutionContext
  ): Promise<SourceResult<TOutput>>;
}
