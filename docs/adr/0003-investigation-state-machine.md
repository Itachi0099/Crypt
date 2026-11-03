# ADR 0003: Investigation Lifecycle State Machine, Budgeting, and Task Idempotency

**Status:** Accepted  
**Date:** 2026-11-03  
**Deciders:** Lead Engineer  
**Consulted:** CRYPT Product Definition v1.0.1  

---

## Context
Autonomous research across complex music graphs can quickly lead to exponential task explosion, infinite recursion (cycles between collaborators and compilations), wasted compute, and untraceable runner failures. An investigation must be strictly bounded, observable, pauseable, and resilient to failure in any individual source adapter.

## Decision

### 1. State Machine Definition
Investigations follow an explicit deterministic finite state machine:
- `queued`: Session created and initial seed tasks generated.
- `running`: Actively executing tasks in the task runner.
- `paused`: Execution suspended by user request or execution pause breakpoint. Pending tasks remain in queue; in-flight tasks finish cleanly.
- `awaiting_approval`: In `semi_autonomous` mode, engine discovered candidate branches requiring human approval before proceeding.
- `completed`: All tasks finished successfully within assigned resource budgets.
- `failed`: System-level fatal error occurred in the orchestrator core.
- `cancelled`: Session aborted by user command; queued tasks are discarded.

Valid transitions:
$$\begin{aligned}
\text{queued} &\rightarrow \text{running} \\
\text{running} &\rightarrow \text{paused} \mid \text{awaiting\_approval} \mid \text{completed} \mid \text{failed} \mid \text{cancelled} \\
\text{paused} &\rightarrow \text{running} \mid \text{cancelled} \\
\text{awaiting\_approval} &\rightarrow \text{running} \mid \text{cancelled}
\end{aligned}$$

### 2. Task Deduplication and Idempotency
Sub-tasks within an excavation are uniquely identified by a canonical deterministic key:
$$\text{dedupKey} = \text{SHA256}(\text{engineName} + ":" + \text{targetEntityType} + ":" + \text{targetEntityId} + ":" + \text{depth})$$
Before dispatching a task:
1. The orchestrator checks if `dedupKey` has already been recorded in `InvestigationTask`.
2. If recorded as `completed` or `running`, the dispatch is suppressed as duplicate.
3. If not recorded, the task is enqueued with `state: pending`.

### 3. Resource & Safety Budgets
Every investigation session enforces four invariant constraints:
1. **Depth Budget ($0 \le d \le 5$):** Root entity starts at $d = 0$. Discovered connections branch at $d + 1$. No tasks are dispatched at $d > \text{maxDepth}$.
2. **Max Tasks (`maxTasks`):** Absolute limit on the number of dispatched tasks (e.g. 50 in R0).
3. **Wall-clock Timeout (`timeoutSeconds`):** An orchestrator timer marks the investigation `completed` (with partial status) if elapsed time expires.
4. **Request Quota (`maxRequests`):** Hard ceiling on adapter queries to prevent abusive traffic.

### 4. Adapter Failure Isolation
Failures in source adapters (e.g. mock returning `rate_limited`, `temporarily_unavailable`, or throwing a parse exception) are caught within an adapter boundary. The runner:
- Records the failure in `InvestigationTask.outcome` and `InvestigationTask.errorMessage`.
- Marks the task `failed`.
- Never terminates the parent investigation.
- Continues processing subsequent queue tasks.

## Consequences

### Positive
- Predictable execution cost and zero risk of runaway processes.
- Users have full interactive control: pause, inspect partial graph findings, approve new branches, or abort cleanly.
- Resilient to upstream flakiness or adapter exceptions.

### Negative / Trade-offs
- Requires persistent task state tracking in PostgreSQL (`InvestigationTask` records).
- Dedup keys must be carefully formulated to avoid suppressing valid re-evaluations under different parameters.
