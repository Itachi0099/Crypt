# ADR 0005: Research Worker Execution Architecture: In-Process vs Distributed

**Status:** Accepted  
**Date:** 2026-11-03  
**Deciders:** Lead Engineer  
**Consulted:** CRYPT Product Definition v1.0.1  

---

## Context
A complete production deployment of CRYPT (Release R2+) will execute autonomous excavation across independent worker processes orchestrated by BullMQ and Redis to handle rate limits, long-running web requests, and parallel scraping tasks.

However, requiring a live Redis server and multiple long-running daemon worker processes during early development, test suites, and Release R0 (which operates exclusively against local mock fixtures with zero external network calls) introduces unnecessary developer friction, fragile test environments, and slow CI turnaround times.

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

### 2. In-Process Async Dispatcher for Release R0
For Release R0, we implement `InProcessTaskDispatcher`:
- Runs directly inside the application process using Node.js / JavaScript asynchronous event loops.
- Manages an in-memory priority queue with configurable concurrency limit.
- Dispatches tasks directly to local adapter instances.
- Fully supports `pause`, `resume`, `cancel`, and state inspection.
- Requires zero external network calls or running Redis daemon to execute end-to-end tests and local verification.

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
- Zero friction for testing and development: Vitest suites, CI workflows, and local Next.js runs work immediately without needing Redis.
- Zero architectural debt: Transitioning to distributed BullMQ workers requires changing only the dispatcher implementation; the domain, ranking, adapters, and UI remain 100% unchanged.
- Fast, deterministic unit and integration tests.

### Negative / Trade-offs
- In-process execution cannot scale across multiple horizontal server nodes; this is acceptable and intended for R0 single-node/local research.
