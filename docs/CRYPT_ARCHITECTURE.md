# CRYPT System Architecture & Technical Blueprint — Release R0

**Version:** 1.0.1  
**Status:** Approved with Amendments (Phase 0)  
**System Class:** Monorepo Distributed Research Engine & Knowledge Graph

---

## 1. Monorepo Structure & Package Topology

CRYPT is organized as a strict pnpm + Turborepo monorepo pinned to **Node.js 22 LTS**. Dependencies flow strictly from outer consumer layers (`apps/web`, `workers/*`) into domain and core packages. Circular dependencies are forbidden and verified via Turborepo task hashing and ESLint boundary rules.

```text
crypt/
├── apps/
│   └── web/                      # Next.js (App Router), React, Tailwind, Cytoscape.js + Accessible Table UI
├── packages/
│   ├── core/                     # Shared utilities, Unicode normalization (NFKC, UTR#39), hashers, canonical JSON
│   ├── domain/                   # Domain models, Zod validation schemas, business rules, state machines
│   ├── database/                 # Prisma client wrapper, database queries, migration helpers, data-origin triggers
│   ├── discovery/                # Investigation runner, budget controller, deduplication engine, persistent FSM
│   ├── ranking/                  # Configurable discovery scoring engine (Ss, Si, So, Sa, Sc)
│   ├── graph/                    # Cytoscape graph serialization, accessible table projections, cluster analysis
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
│   ├── CRYPT_DOMAIN_MODEL.md
│   └── R0_TASK_BREAKDOWN.md
├── prisma/
│   ├── schema.prisma             # Canonical Prisma schema
│   ├── migrations/               # SQL migrations (including dataOrigin integrity triggers & checks)
│   └── seed.ts                   # Seed script populating demo fixtures
├── tests/
│   ├── contracts/                # Adapter contract test suite
│   ├── e2e/                      # Playwright end-to-end tests
│   └── fixtures/                 # Golden Unicode test fixtures & seed data
├── docker-compose.yml            # Local PostgreSQL (port 5432) and Redis (port 6379)
├── .nvmrc                        # 22.17.1 (Node 22 LTS)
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
        UI_Table["Accessible Relationship Table & List View"]
        UI_Vault["Discovery Vault"]
    end

    subgraph API ["Application API Layer (apps/web/src/app/api)"]
        API_Inv["/api/investigations"]
        API_Graph["/api/graph"]
        API_Vault["/api/vault"]
    end

    subgraph Orchestration ["Orchestration & Engine (packages/discovery)"]
        SM["Investigation State Machine (Persistent FSM)"]
        BudgetCtrl["Budget & Depth Controller"]
        Dedup["Canonical JSON Task Deduplicator (SHA-256)"]
        Dispatcher["Task Dispatcher Interface"]
    end

    subgraph Workers ["Worker Abstraction Layer (workers/* & in-process)"]
        LocalWorker["In-Process Task Runner (R0 Persistent)"]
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
        PG[("PostgreSQL 16 (Entities, Typed FKs, Reviews, Triggers)")]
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

## 3. Accessible Graph & Table Dual-View Architecture

To meet strict accessibility standards and provide complete screen-reader compatibility:

1. **Interactive Cytoscape Canvas:** High-performance visual canvas for visual spatial exploration of entities, clusters, and directed relationship paths.
2. **Accessible Relationship Table View (`RelationshipTable`):**
   - Implemented as a semantic HTML table with ARIA attributes (`role="table"`, `aria-sort`, `role="row"`, `role="cell"`).
   - Fully keyboard-navigable (`Tab`, arrow keys, `Enter` to open inspector).
   - Columns: Source Entity, Relationship Type, Target Entity, Assertion Status, Confidence (0–100), Evidence Count, Actions.
   - Screen readers announce row focus, assertion status, and connected evidence counts.
   - Users can toggle smoothly between Graph view and Table view via an accessible tab controller or keyboard shortcut (`Alt + V`).

---

## 4. Research Orchestration & State Machine Architecture

### 4.1 Investigation Finite State Machine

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

### 4.2 State Machine Persistence Guarantee

- **Zero-In-Memory-Only State:** On **every state transition** (`queued` $\rightarrow$ `running` $\rightarrow$ `paused` $\rightarrow$ `awaiting_approval` $\rightarrow$ `completed` | `failed` | `cancelled`), the state, progress metrics, and timestamps are written directly to PostgreSQL within a transaction.
- **Task State Transitions:** Each task transition (`pending` $\rightarrow$ `running` $\rightarrow$ `completed` | `failed`) updates `InvestigationTask` synchronously in the database.
- **Process Restart Resumption:** If the application process terminates or restarts, on boot the orchestrator detects investigations in `running` or `paused` state and resumes unfinished tasks without duplicate processing.

### 4.3 Task Deduplication & Idempotency

To prevent redundant queries across overlapping branch excavations, every sub-task computes an immutable deduplication key using RFC 8785 Canonical JSON Serialization:
$$\text{taskKey} = \text{SHA256}(\text{CanonicalJSON}(\{\text{depth}, \text{engineName}, \text{parameters}, \text{targetEntityId}, \text{targetEntityType}\}))$$
Object keys are sorted recursively, strings are NFC-normalized, and undefined values are omitted.

---

## 5. Typed Foreign Key Relationship Endpoints

Rather than using unconstrained polymorphic string pairs (`fromEntityType: string, fromEntityId: string`), `Relationship` declares explicit, strongly typed foreign key columns:

- `fromArtistId`, `fromReleaseId`, `fromLabelId`
- `toArtistId`, `toReleaseId`, `toLabelId`

Enforced via PostgreSQL CHECK constraints ensuring mutually exclusive endpoints:

```sql
CHECK (((fromArtistId IS NOT NULL)::int + (fromReleaseId IS NOT NULL)::int + (fromLabelId IS NOT NULL)::int) = 1)
CHECK (((toArtistId IS NOT NULL)::int + (toReleaseId IS NOT NULL)::int + (toLabelId IS NOT NULL)::int) = 1)
```

Each relationship also connects to an append-only audit trail: `RelationshipReview` (`relationshipId`, `reviewerType`, `userId`, `action`, `confidence`, `note`, `createdAt`).

---

## 6. Data Origin Isolation & Integrity Trigger

To mathematically prevent synthetic `demo` data from contaminating production `real` research graphs:

- Every table has an indexed column `dataOrigin: DataOrigin ('demo' | 'real')`.
- A raw-SQL trigger enforces: **A `real` record can never reference a `demo` record.**
- Any attempt to create a `real` Relationship, Release, or Track referencing a `demo` entity will abort the transaction with an explicit `DataOriginViolation` error.
- Verified by a dedicated database constraint unit/integration test.
