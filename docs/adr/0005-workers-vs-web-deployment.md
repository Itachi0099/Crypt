# ADR 0005: Research Worker Execution Architecture: In-Process vs Distributed

**Status:** Accepted (Amended)  
**Date:** 2026-11-03  
**Deciders:** Lead Engineer  
**Consulted:** CRYPT Product Definition v1.0.1

---

## Context

A complete production deployment of CRYPT (Release R2+) will execute autonomous excavation across independent worker processes orchestrated by BullMQ and Redis to handle rate limits, long-running web requests, and parallel scraping tasks.

However, requiring a live Redis server and multiple long-running daemon worker processes during early development, test suites, and Release R0 (which operates exclusively against local mock fixtures with zero external network calls) introduces unnecessary developer friction, fragile test environments, and slow CI turnaround times.

Furthermore, if an in-process runner restarts (or crashes), ongoing investigations must not be lost or left in corrupted indeterminate states.

## Decision

### 1. Abstract Task Dispatcher Contract

We establish an abstract `ITaskDispatcher` and `ResearchWorker` interface in `packages/discovery` and `packages/core`. All orchestration code dispatches research tasks against this interface rather than binding directly to BullMQ or Redis:

```typescript
export interface ITaskDispatcher {
  dispatchTask(task: ResearchTask): Promise<TaskDispatchResult>;
  pauseInvestigation(investigationId: string): Promise<void>;
  resumeInvestigation(investigationId: string): Promise<void>;
  cancelInvestigation(investigationId: string): Promise<void>;
  getInvestigationProgress(investigationId: string): Promise<InvestigationProgress>;
}
```

### 2. In-Process Async Dispatcher with Persistent State

For Release R0, we implement `InProcessTaskDispatcher`:

- Runs directly inside the application process using Node.js asynchronous event loops.
- Manages an in-memory priority queue with configurable concurrency limit.
- Dispatches tasks directly to local adapter instances.
- Fully supports `pause`, `resume`, `cancel`, and state inspection.
- **State Persistence on Every Transition:** Investigation state (`queued`, `running`, `paused`, `awaiting_approval`, `completed`, `failed`, `cancelled`) and every task state transition (`pending` $\rightarrow$ `running` $\rightarrow$ `completed` | `failed` | `skipped`) is **synchronously persisted to PostgreSQL** within database transactions.
- **Resumability After Restart:** If the web process terminates or restarts, on boot the orchestrator detects investigations in `running` or `paused` state, reconciles unfinished `InvestigationTask` records, and seamlessly resumes pending tasks without data loss or re-executing completed tasks.

### 3. Scaffolded BullMQ / Redis Workers for Future Releases

We scaffold the BullMQ queue and worker structures under `workers/*`:

- `workers/identity/`
- `workers/labels/`
- `workers/archives/`
- `workers/excavation/`
- Docker Compose includes Redis 7 to validate queue connectivity and future worker deployment readiness.
- The system can switch between `InProcessTaskDispatcher` and `BullMQTaskDispatcher` via a single environment variable: `RESEARCH_RUNNER_MODE="in_process" | "bullmq"`.

## Consequences

### Positive

- Investigations survive application restarts with zero data corruption.
- Zero friction for testing and development: Vitest suites, CI workflows, and local Next.js runs work immediately without needing Redis.
- Zero architectural debt: Transitioning to distributed BullMQ workers requires changing only the dispatcher implementation; the domain, ranking, adapters, and UI remain 100% unchanged.
- Fast, deterministic unit and integration tests.

### Negative / Trade-offs

- Writing to PostgreSQL on every task state transition adds database I/O, which is optimal for research auditability and safety in R0.
