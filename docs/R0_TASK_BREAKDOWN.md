# CRYPT Release R0: Foundation & Discovery Core — Task Breakdown

**Version:** 1.0.0  
**Status:** Approved for Implementation (Phase 0 Deliverable)  
**Methodology:** Gated Phases with Strict Review & Stop-Points

---

## Phase Summary & Dependency Graph

```mermaid
flowchart TD
    P0["Phase 0: Docs & Specification (Complete)"] --> P1["Phase 1: Repository Foundation (R0.1)"]
    P1 --> P2["Phase 2: Domain & Persistence (R0.2)"]
    P2 --> P3["Phase 3: Research Contracts (R0.3)"]
    P3 --> P4["Phase 4: Investigation Engine & Ranking (R0.5 Backend)"]
    P4 --> P5["Phase 5: Frontend Interface (R0.4 + R0.5 UI)"]
    P5 --> P6["Phase 6: Acceptance Suite & Release Freeze"]
```

---

## Phase 1 — Repository Foundation (R0.1)

**Objective:** Establish monorepo scaffolding, strict TypeScript configs, linting, testing, Docker orchestration, and CI pipelines.

- **Task 1.1:** Initialize pnpm workspace and Turborepo configuration (`turbo.json`, `pnpm-workspace.yaml`).
- **Task 1.2:** Scaffold monorepo packages:
  - `packages/core`: Utilities, Unicode helpers, result types.
  - `packages/domain`: Zod schemas, domain interfaces, state machine types.
  - `packages/database`: Prisma client wrapper and connection management.
  - `packages/discovery`: Investigation engine contracts.
  - `packages/ranking`: Scoring types and formulas.
  - `packages/graph`: Graph data structures.
  - `packages/source-adapters`: Adapter interfaces.
- **Task 1.3:** Scaffold Next.js application (`apps/web`) with React 18/19, App Router, TypeScript strict mode, and Tailwind CSS.
- **Task 1.4:** Configure code quality toolchain: ESLint (with monorepo boundary rules), Prettier, and TypeScript base config.
- **Task 1.5:** Configure test infrastructure: Vitest for unit/integration tests and Playwright for e2e tests.
- **Task 1.6:** Configure Docker Compose with PostgreSQL 16 (port 5432) and Redis 7 (port 6379) with healthchecks.
- **Task 1.7:** Implement environment variable validation with Zod (`@crypt/core` / `env.ts`).
- **Task 1.8:** Create GitHub Actions CI workflow (`.github/workflows/ci.yml`) executing lint, typecheck, unit tests, and build.
- **Stop Point:** Run CI locally, verify zero warnings, stop for Phase 1 approval.

---

## Phase 2 — Domain and Persistence (R0.2)

**Objective:** Implement the validated Prisma schema, database migrations, Unicode processing utilities, and golden test fixtures.

- **Task 2.1:** Finalize `prisma/schema.prisma` with all domain models (`Artist`, `Alias`, `Release`, `Track`, `Label`, `PlatformProfile`, `Source`, `Evidence`, `Relationship`, `RelationshipEvidence`, `Investigation`, `InvestigationTask`, `Finding`, `AvailabilitySnapshot`, `VaultCollection`, `VaultItem`) enforcing `dataOrigin: demo`.
- **Task 2.2:** Generate initial migration script.
- **Task 2.3:** Implement Unicode utility library in `packages/core`:
  - `toNfc(raw: string): string`
  - `toCaseFoldedKey(raw: string): string`
  - `toSkeletonKey(raw: string): string` (UTR #39 confusables skeleton algorithm)
- **Task 2.4:** Build unit test suite for Unicode utilities covering all golden test fixtures:
  - Symbol-only names (e.g. `⣾⣽⣻⢿`, `†‡†`, `//▽▲▽\\`)
  - Fullwidth typography (e.g. `ＮＥＯ ＴＯＫＹＯ`)
  - Combining characters & Zalgo (e.g. `V̴O̴I̴D̴`)
  - RTL scripts (Arabic, Hebrew) mixed with punctuation
  - Emojis and multi-byte surrogate pairs (e.g. `🔮✨`)
  - Collision test: Two unrelated artists sharing a confusables skeleton (e.g., Cyrillic `а` vs Latin `a`).
- **Task 2.5:** Create comprehensive seed script (`prisma/seed.ts`) populating demo underground music catalog.
- **Stop Point:** Run migrations, seeds, and Unicode unit tests; verify database state, stop for Phase 2 approval.

---

## Phase 3 — Research Contracts (R0.3)

**Objective:** Define typed interfaces, Zod validation schemas, and mock adapters implementing all adapter outcomes.

- **Task 3.1:** Define TypeScript contracts & Zod schemas for:
  - `SourceAdapter<TInput, TOutput>`
  - `SourceResult<T>`
  - `ResearchWorker`
  - `ResearchTask`
  - `Finding`
  - `ConfidenceScore`
  - `RelationshipEvidence`
  - `DiscoveryRanking`
- **Task 3.2:** Implement Mock Source Adapters:
  - `MockIdentityHunter`
  - `MockAliasHunter`
  - `MockSoundHunter`
  - `MockLabelHunter`
  - `MockArchiveHunter`
- **Task 3.3:** Ensure mock adapters support and simulate every outcome of `AdapterOutcome`:
  - `success`, `partial`, `no_results`, `rate_limited`, `auth_required`, `temporarily_unavailable`, `unsupported`.
- **Task 3.4:** Build an automated adapter contract test suite (`tests/contracts/adapter-contract.test.ts`) that validates conformance of any adapter to the specification.
- **Stop Point:** Run adapter contract tests, verify all outcomes, stop for Phase 3 approval.

---

## Phase 4 — Investigation Engine and Ranking (R0.5 Backend)

**Objective:** Build the state-machine research orchestrator and configurable ranking engine.

- **Task 4.1:** Implement the Investigation State Machine runner in `packages/discovery`:
  - Enforce transitions: `queued` $\rightarrow$ `running` $\rightarrow$ `paused` $\rightarrow$ `awaiting_approval` $\rightarrow$ `completed` | `failed` | `cancelled`.
  - Implement interactive controls: `pause()`, `resume()`, `cancel()`, `inspect()`.
- **Task 4.2:** Implement deduplication engine with SHA-256 task keys.
- **Task 4.3:** Implement budget & depth enforcement (depth 0–5, maxTasks, timeoutMs, maxRequests).
- **Task 4.4:** Implement fault-isolation wrapper preventing adapter errors from terminating the session.
- **Task 4.5:** Implement `packages/ranking`:
  - Formula: $S = w_s S_s + w_i S_i + w_o S_o + w_a S_a + w_c S_c$
  - Externalized configuration schema for weights.
  - Strict evidence confidence gate filter.
  - Unit tests verifying weight variations, edge cases, and confidence gating.
- **Task 4.6:** Build seeded demo investigation producing:
  - 1 artist, 1 alternate identity, 3 releases, 2 label connections, 5 connected artists, and evidence on every relationship.
- **Stop Point:** Run investigation runner integration tests, verify demo output graph, stop for Phase 4 approval.

---

## Phase 5 — Frontend Interface (R0.4 + R0.5 UI)

**Objective:** Implement the four user-facing screens in `apps/web` with Cytoscape.js and demo badging.

- **Task 5.1:** Implement shared UI layout:
  - Dark theme aesthetic matching underground research aesthetic.
  - Global `[DEMO]` data origin indicator badge.
  - Keyboard navigation and accessible contrast compliance.
- **Task 5.2:** Build Screen A — Excavation Dashboard:
  - Search bar for entities/queries.
  - Recent excavations list, trending underground discoveries, surfaced aliases, and progress bars.
- **Task 5.3:** Build Screen B — Investigation Interface:
  - Configuration panel: starting entity, depth slider (0–5), engine selectors, autonomy mode (`fully_autonomous` vs `semi_autonomous`), budgets (`maxTasks`, `timeoutSeconds`), and approval requirements.
  - Live progress display and control actions (pause, resume, cancel).
- **Task 5.4:** Build Screen C — Interactive Cytoscape Discovery Graph:
  - Visual node rendering (Artists, Aliases, Releases, Labels) with distinct node styles.
  - Directed typed edges (`ALIAS_OF`, `RELEASED_ON`, `COLLABORATED_WITH`).
  - Interactive edge click opening Provenance Inspector (displaying attached `Evidence` items and confidence).
  - Interactive node click triggering "Launch Excavation From Here".
- **Task 5.5:** Build Screen D — Discovery Vault:
  - Collection manager with saved artists, releases, and subgraphs.
  - Detailed discovery breakdown card showing $S, S_s, S_i, S_o, S_a, S_c$, evidence snippet, and source link.
- **Stop Point:** Verify UI manually and via component tests, stop for Phase 5 approval.

---

## Phase 6 — Acceptance and Release Freeze

**Objective:** Execute full R0 verification, Playwright end-to-end tests, production build, and deliver the completion report.

- **Task 6.1:** Run acceptance test suite verifying all 10 R0 criteria:
  1. Unicode identity preservation
  2. Multiple aliases
  3. Artist name collision handling
  4. Relationship persistence
  5. Source provenance traceability
  6. Graph rendering
  7. Investigation state management
  8. Mock adapter contract compliance
  9. TypeScript typecheck with zero errors
  10. Successful production build (`pnpm build`)
- **Task 6.2:** Implement Playwright end-to-end test executing the end-to-end demo excavation workflow.
- **Task 6.3:** Author R0 Completion Report and propose the roadmap plan for R1 (Real Identity Resolution Engine).
- **Stop Point:** Present final report for sign-off.
