import { AutonomyMode, DataOrigin, InvestigationState, TaskState } from "@crypt/domain";

export interface InvestigationBudgets {
  maxDepth: number;
  maxTasks: number;
  timeoutSeconds: number;
  maxRequests: number;
}

export interface InvestigationSession {
  id: string;
  dataOrigin: DataOrigin;
  title: string;
  state: InvestigationState;
  autonomyMode: AutonomyMode;
  targetEntityType: string;
  targetEntityId: string;
  budgets: InvestigationBudgets;
  completedTasks: number;
  failedTasks: number;
  startedAt?: Date;
  finishedAt?: Date;
}

export interface TaskRecord {
  id: string;
  investigationId: string;
  dedupKey: string;
  engineName: string;
  targetEntityType: string;
  targetEntityId: string;
  depth: number;
  state: TaskState;
  outcome?: string;
  errorMessage?: string;
}

export interface TaskDedupInput {
  engineName: string;
  targetEntityType: string;
  targetEntityId: string;
  depth: number;
  parameters?: Record<string, unknown>;
}
