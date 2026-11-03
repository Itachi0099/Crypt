# CRYPT System Architecture & Technical Blueprint — Release R0

**Version:** 1.0.0  
**Status:** Approved for Implementation (Phase 0)  
**System Class:** Monorepo Distributed Research Engine & Knowledge Graph  

---

## 1. Monorepo Structure & Package Topology

CRYPT is organized as a strict pnpm + Turborepo monorepo. Dependencies flow strictly from outer consumer layers (`apps/web`, `workers/*`) into domain and core packages. Circular dependencies are forbidden and verified via Turborepo task hashing and ESLint boundary rules.

```text
crypt/
├── apps/
│   └── web/                      # Next.js (App Router), React, Tailwind, Cytoscape.js UI
├── packages/
│   ├── core/                     # Shared utilities, Unicode normalization, hashers, result types
│   ├── domain/                   # Domain models, Zod validation schemas, business rules, state machines
│   ├── database/                 # Prisma client wrapper, database queries, migration helpers
│   ├── discovery/                # Investigation runner, budget controller, deduplication engine
│   ├── ranking/                  # Configurable discovery scoring engine (Ss, Si, So, Sa, Sc)
│   ├── graph/                    # Cytoscape graph serialization, graph traversal, cluster analysis
│   └── source-adapters/          # SourceAdapter interface and mock implementations (Identity, Alias, etc.)
├── workers/
│   ├── identity/                 # Identity & alias resolution worker definition
│   ├── labels/                   # Label and roster crawler worker definition
│   ├── archives/                 # Archive & lost-media investigator worker definition
│   └── excavation/               # Investigation task orchestrator worker definition
├── docs/
│   ├── adr/                      # Architectural Decision Records (0001 through 0005)
│   ├── CRYPT_PRD.md
│   ├── CRYPT_ARCHITECTURE.md
│   └── CRYPT_DOMAIN_MODEL.md
├── prisma/
│   ├── schema.prisma             # Canonical Prisma schema
│   ├── migrations/               # SQL migrations
│   └── seed.ts                   # Seed script populating demo fixtures
├── tests/
│   ├── contracts/                # Adapter contract test suite
│   ├── e2e/                      # Playwright end-to-end tests
│   └── fixtures/                 # Golden Unicode test fixtures & seed data
├── docker-compose.yml            # Local PostgreSQL (port 5432) and Redis (port 6379)
├── pnpm-workspace.yaml
├── turbo.json
└── package.json
```

---

## 2. High-Level Architectural Layers

```mermaid
flowchart TD
    subgraph Presentation ["Presentation Layer (apps/web)"]
        UI_Dash["Excavation Dashboard"]
        UI_Inv["Investigation Interface"]
        UI_Graph["Cytoscape Discovery Graph"]
        UI_Vault["Discovery Vault"]
    end

    subgraph API ["Application API Layer (apps/web/src/app/api)"]
        API_Inv["/api/investigations"]
        API_Graph["/api/graph"]
        API_Vault["/api/vault"]
    end

    subgraph Orchestration ["Orchestration & Engine (packages/discovery)"]
        SM["Investigation State Machine"]
        BudgetCtrl["Budget & Depth Controller"]
        Dedup["Task Deduplicator (Hash Key)"]
        Dispatcher["Task Dispatcher Interface"]
    end

    subgraph Workers ["Worker Abstraction Layer (workers/* & in-process)"]
        LocalWorker["In-Process Task Runner (R0)"]
        BullMQWorker["BullMQ Worker Pool (Scaffolded)"]
    end

    subgraph Adapters ["Source Adapter Layer (packages/source-adapters)"]
        AdapterContract["SourceAdapter Interface"]
        MockIdentity["Mock Identity Hunter"]
        MockAlias["Mock Alias Hunter"]
        MockSound["Mock Sound Hunter"]
        MockLabel["Mock Label Hunter"]
        MockArchive["Mock Archive Hunter"]
    end

    subgraph RankingEngine ["Ranking Engine (packages/ranking)"]
        ScoreCalc["Scoring Engine (Ss, Si, So, Sa, Sc)"]
        GateFilter["Evidence Confidence Gater"]
    end

    subgraph Persistence ["Persistence Layer (packages/database & Docker)"]
        Prisma["Prisma ORM Client"]
        PG[("PostgreSQL 16 (Entities & Provenance)")]
        Redis[("Redis 7 (Queues & Cache)")]
    end

    Presentation --> API
    API --> Orchestration
    Orchestration --> RankingEngine
    Orchestration --> Dispatcher
    Dispatcher --> LocalWorker
    Dispatcher -.-> BullMQWorker
    LocalWorker --> Adapters
    BullMQWorker -.-> Adapters
    Adapters --> Prisma
    Orchestration --> Prisma
    API --> Prisma
    Prisma --> PG
    BullMQWorker -.-> Redis
```

---

## 3. Research Orchestration & State Machine Architecture

### 3.1 Investigation Finite State Machine
Every investigation lifecycle conforms to a deterministic state machine:

```mermaid
stateDiagram-v2
    [*] --> queued: User launches investigation
    queued --> running: Engine claims session
    running --> paused: User or budget pause
    paused --> running: User resumes
    running --> awaiting_approval: Semi-auto discovery gate
    awaiting_approval --> running: User approves branch
    running --> completed: All tasks finished within budget
    running --> failed: Unrecoverable system error
    running --> cancelled: User manually aborts
    paused --> cancelled: User aborts while paused
    awaiting_approval --> cancelled: User aborts approval
    completed --> [*]
    failed --> [*]
    cancelled --> [*]
```

### 3.2 State Machine Transition Rules
- **queued $\rightarrow$ running:** Triggered when the orchestrator initializes the task queue and seeds the initial tasks.
- **running $\rightarrow$ paused:** Triggered explicitly by user interaction via the web terminal or when reaching an excavation pause point.
- **paused $\rightarrow$ running:** Resumes execution of pending tasks without resetting task counts.
- **running $\rightarrow$ awaiting_approval:** In `semi_autonomous` mode, when an engine discovers candidate entities exceeding an exploration threshold, execution suspends until user grants approval.
- **running $\rightarrow$ completed:** Evaluated when all queued tasks have executed or when the maximum depth / task budget has been exhausted cleanly.
- **cancelled:** Terminal state reachable from `running`, `paused`, or `awaiting_approval`. Clears any pending sub-tasks and records final metrics.

### 3.3 Task Deduplication & Idempotency
To prevent redundant queries across overlapping branch excavations, every sub-task computes an immutable deduplication key:
$$\text{taskKey} = \text{SHA256}(\text{engineName} + ":" + \text{entityType} + ":" + \text{entityId} + ":" + \text{depth})$$
If a task key already exists in the `InvestigationTask` table for the current session or globally within a cache TTL, execution is skipped, returning the cached outcome.

### 3.4 Budget & Safety Enforcement
Every investigation enforces strict runtime boundaries:
1. **Depth Limit ($0 \le d \le 5$):** Any discovered connection at depth $d = d_{\text{max}}$ cannot generate outbound sub-tasks.
2. **Task Limit (`maxTasks`):** Hard ceiling on total tasks dispatched (default 50 for R0).
3. **Timeout (`timeoutMs`):** In-process timer that transitions the session to `completed` (with a timeout warning) if elapsed time expires.
4. **Request Limit (`maxRequests`):** Hard quota on simulated/actual adapter invocations.

---

## 4. Worker Execution Abstraction: In-Process vs Distributed

### 4.1 The Dual-Mode Task Dispatcher
In production (R2+), research jobs will be processed by distributed BullMQ workers backed by Redis. In Release R0, the platform must run entirely in-process without requiring a live Redis daemon for simple test executions, yet preserve the identical asynchronous interface.

```typescript
export interface ITaskDispatcher {
  dispatchTask(task: ResearchTask): Promise<TaskDispatchResult>;
  pauseInvestigation(investigationId: string): Promise<void>;
  resumeInvestigation(investigationId: string): Promise<void>;
  cancelInvestigation(investigationId: string): Promise<void>;
}
```

- **`InProcessTaskDispatcher` (R0 default):** Implements `ITaskDispatcher` using TypeScript asynchronous event loop and in-memory priority queue. Executes tasks sequentially or with controlled concurrency (`concurrency: 3`).
- **`BullMQTaskDispatcher` (Scaffolded):** Enqueues tasks into Redis queues (`crypt:tasks:identity`, `crypt:tasks:labels`, etc.) for worker containers to consume.

This architecture ensures that business logic in `packages/discovery` has zero direct coupling to Redis or BullMQ.

---

## 5. Source Adapter Architecture & Error Isolation

### 5.1 Standardized Adapter Contract
All discovery engines implement the uniform `SourceAdapter` contract:

```typescript
export interface SourceAdapter<TInput, TOutput> {
  readonly id: string;
  readonly name: string;
  readonly supportedEntityTypes: readonly EntityType[];
  
  execute(
    task: ResearchTask<TInput>, 
    context: AdapterExecutionContext
  ): Promise<SourceResult<TOutput>>;
}
```

### 5.2 Decoupled Enums: Availability vs Adapter Outcome
The architecture strictly decouples adapter operational health from external content availability:

- **`AdapterOutcome`** (`success` | `partial` | `no_results` | `rate_limited` | `auth_required` | `temporarily_unavailable` | `unsupported`): Reports whether the adapter successfully queried its data provider.
- **`AvailabilitySnapshot.state`** (`not_found` | `not_indexed` | `unavailable` | `deleted` | `historically_archived`): Reports the historical preservation state of a specific audio release or track.

### 5.3 Fault Isolation Guarantee
The runner wraps every adapter call in a strict fault-isolation barrier:
1. Try/catch boundary catching all synchronous exceptions and unhandled rejections.
2. If an adapter throws or returns `temporarily_unavailable`, the runner logs the error into `InvestigationTaskLog`.
3. The parent investigation **never terminates or crashes**. It increments the error counter and proceeds with other sibling tasks.

---

## 6. Configurable Ranking & Provenance Gating

### 6.1 Multi-Dimensional Discovery Score
The discovery ranking score $S \in [0, 100]$ evaluates underground recommendations across five orthogonal dimensions:

$$S = w_s S_s + w_i S_i + w_o S_o + w_a S_a + w_c S_c$$

- $S_s$ (**Sound Similarity**): Timbral and sonic affinity.
- $S_i$ (**Identity Uniqueness**): Cryptic nature, unusual typography, homoglyphs.
- $S_o$ (**Obscurity**): Inverse popularity calculated across multi-source metrics.
- $S_a$ (**Archive Significance**): Historical value, inactive label, rarity.
- $S_c$ (**Connection Relevance**): Graph proximity and shared collaborator density.

### 6.2 Dynamic Configuration Injection
Weights are loaded from a validated schema configuration (`RankingConfig`):
```typescript
export interface RankingConfig {
  weights: {
    ws: number; // default 0.20
    wi: number; // default 0.20
    wo: number; // default 0.30 (obscurity prioritised)
    wa: number; // default 0.15
    wc: number; // default 0.15
  };
  minEvidenceConfidenceGate: number; // e.g. 50 (0-100)
}
```

### 6.3 Separation of Confidence and Ranking
Evidence confidence ($C_e \in [0, 100]$) is **never added** to $S$. If an entity or relationship has $C_e < \text{minEvidenceConfidenceGate}$, it is rejected at the gate or marked unverified. It cannot masquerade as high discovery quality through high confidence.

---

## 7. Data Origin Enforcement (`demo` vs `real`)

To guarantee strict compliance with testing boundaries and ensure no synthetic or mock facts are ever confused with verified music data:
1. Every entity table in PostgreSQL contains a required `dataOrigin` column backed by an enum:
   ```prisma
   enum DataOrigin {
     demo
     real
   }
   ```
2. In R0, 100% of seed data, mock fixtures, and generated discoveries are stamped with `dataOrigin: demo`.
3. The frontend presentation layer renders an explicit visual badge `[DEMO]` on all screens (Dashboard, Graph nodes/edges, Vault cards, Investigation findings) whenever `dataOrigin === "demo"`.
