# CRYPT Release R0: Foundation & Discovery Core — Progress Tracker

This tracker retains the original R0 plan. The live application is a review
preview. A checked implementation or verification task records evidence of
work. Formal approval requires its own record.

GitHub Actions [run 48829320292](https://github.com/Itachi0099/Crypt/actions/runs/48829320292)
passed lint, typecheck, unit tests, the production build, PostgreSQL 16
migrations and constraint tests, and Chromium Playwright. No approval record
was found for the phased stops or release freeze. See the
[verification report](docs/R0_COMPLETION_REPORT.md) for scope and remaining checks.

## Phase 1 — Repository Foundation (R0.1)

- [x] P1.01 Initialize pnpm workspace and Turborepo configuration; done when `pnpm-workspace.yaml`, `turbo.json`, and root scripts are configured and functional
- [x] P1.02 Configure root TypeScript base configuration; done when `tsconfig.base.json` provides strict compiler settings and path aliases for all workspace packages
- [ ] P1.03 Complete the code quality toolchain. Workspace ESLint passes and Prettier is configured. The planned monorepo boundary rules and editor configuration are still open.
- [x] P1.04 Scaffold `packages/core` workspace package; done when package manifest, tsconfig, build scripts, and baseline export structure are in place
- [x] P1.05 Scaffold `packages/domain` workspace package; done when package manifest, tsconfig, and core package dependencies build cleanly
- [x] P1.06 Scaffold `packages/database` workspace package; done when package manifest, tsconfig, and Prisma integration dependencies build cleanly
- [x] P1.07 Scaffold `packages/discovery`, `packages/ranking`, `packages/graph`, and `packages/source-adapters` packages; done when all manifests and tsconfigs build with zero errors
- [x] P1.08 Scaffold Next.js application (`apps/web`); done when Next.js with React, App Router, TypeScript strict mode, and Tailwind CSS compiles and renders
- [x] P1.09 Implement environment variable validation with Zod in `@crypt/core`; done when `env.ts` parses and validates required database and app variables
- [x] P1.10 Configure test infrastructure; done when Vitest runs package unit tests and Playwright configuration is initialized for `apps/web`
- [ ] P1.11 Configure Docker Compose orchestration; done when PostgreSQL 16 (port 5432) and Redis 7 (port 6379) services start with healthy status checks
- [x] P1.12 Configure GitHub Actions CI workflow; done when `.github/workflows/ci.yml` executes lint, typecheck, unit tests, and build on pull requests
- [ ] P1.13 Execute and verify full Phase 1 CI pipeline locally; done when lint, typecheck, unit tests, and build complete with zero errors and zero warnings (Phase 1 Stop-Point)

## Phase 2 — Domain and Persistence (R0.2)

- [x] P2.01 Define identity and catalog models in `prisma/schema.prisma`; done when `Artist`, `Alias`, `Release`, `Track`, `Label`, and `PlatformProfile` models enforce `dataOrigin`
- [x] P2.02 Define provenance, evidence, and audit models in `prisma/schema.prisma`; done when `Source`, `Evidence`, `Relationship`, `RelationshipReview`, and `RelationshipEvidence` are fully defined
- [x] P2.03 Define investigation, discovery, and vault models in `prisma/schema.prisma`; done when `Investigation`, `InvestigationTask`, `Finding`, `AvailabilitySnapshot`, `VaultCollection`, and `VaultItem` are fully defined
- [x] P2.04 Implement PostgreSQL migration with typed FK endpoint CHECK constraints; done when migration enforces mutually exclusive endpoints on `Relationship` table
- [x] P2.05 Implement PostgreSQL dataOrigin isolation triggers in migration; done when trigger aborts transactions attempting to link `real` entities to `demo` entities
- [x] P2.06 Implement Prisma client wrapper and connection management in `packages/database`; done when Prisma client exports typed query interfaces and lifecycle hooks
- [x] P2.07 Implement Unicode NFC normalization (`toNfc`) and case-folded key (`toCaseFoldedKey`) utilities in `packages/core`; done when utilities produce correct canonical representations
- [x] P2.08 Implement Unicode confusables skeleton algorithm (`toSkeletonKey`) in `packages/core`; done when UTR #39 and symbol fallback (`sym:NFC(...)`) generate stable collision-detecting keys
- [x] P2.09 Build Unicode utility unit test suite in `packages/core`; done when tests pass for symbol-only names, fullwidth typography, Zalgo combining characters, RTL text, and emojis
- [x] P2.10 Implement Unicode collision unit tests; done when distinct artists sharing homoglyphic skeleton keys are detected without false identity equivalence
- [x] P2.11 Implement database schema and constraint integration tests; done when typed FK constraints and dataOrigin triggers are verified against live PostgreSQL
- [x] P2.12 Create comprehensive demo catalog seed script (`prisma/seed.cjs`); done when the seed script populates demo underground artists, releases, labels, relationships, and evidence
- [x] P2.13 Verify database migrations, seeds, and Unicode unit tests. The cited CI run passed these checks on PostgreSQL 16. Phase 2 sign-off remains unrecorded.

## Phase 3 — Research Contracts (R0.3)

- [x] P3.01 Define core adapter TypeScript types and Zod schemas in `packages/domain`; done when `SourceAdapter`, `SourceResult`, `AdapterOutcome`, and `ConfidenceScore` schemas validate correctly
- [ ] P3.02 Define research task, finding, and worker contracts in `packages/domain`; done when `ResearchTask`, `ResearchWorker`, `Finding`, and `DiscoveryRanking` schemas validate correctly
- [ ] P3.03 Build automated adapter contract test harness (`tests/contracts/adapter-contract.test.ts`); done when harness verifies adapter compliance with all 7 `AdapterOutcome` states
- [x] P3.04 Implement `MockIdentityHunter` adapter in `packages/source-adapters`; done when mock adapter simulates all outcomes and returns typed artist identity candidates
- [x] P3.05 Implement `MockAliasHunter` adapter in `packages/source-adapters`; done when mock adapter simulates all outcomes and returns typed alias relationship candidates
- [x] P3.06 Implement `MockSoundHunter` adapter in `packages/source-adapters`; done when mock adapter simulates all outcomes and returns typed sonic similarity relationships
- [x] P3.07 Implement `MockLabelHunter` adapter in `packages/source-adapters`; done when mock adapter simulates all outcomes and returns typed label catalog and roster affiliations
- [x] P3.08 Implement `MockArchiveHunter` adapter in `packages/source-adapters`; done when mock adapter simulates all outcomes and returns typed availability snapshots and historical proofs
- [x] P3.09 Execute adapter contract test suite across all mock adapters; done when all 5 mock adapters achieve 100% test pass rate across all 7 outcome conditions (Phase 3 Stop-Point)

## Phase 4 — Investigation Engine and Ranking (R0.5 Backend)

- [x] P4.01 Implement canonical JSON serialization (RFC 8785) and SHA-256 task deduplication key generator in `packages/core`; done when task keys are deterministic and ignore key order
- [x] P4.02 Implement Investigation Finite State Machine in `packages/discovery`; done when transitions between `queued`, `running`, `paused`, `awaiting_approval`, `completed`, `failed`, and `cancelled` are strictly enforced
- [x] P4.03 Implement state machine persistence in `packages/discovery`; done when every FSM transition and task state update writes synchronously to PostgreSQL within a transaction
- [x] P4.04 Implement interactive investigation controls; done when `pause()`, `resume()`, `cancel()`, and `inspect()` methods control execution and handle process restart resumption
- [x] P4.05 Implement investigation budget and depth controller; done when limits on depth (0–5), `maxTasks`, `timeoutMs`, and `maxRequests` halt expansion and transition state properly
- [x] P4.06 Implement adapter fault-isolation execution wrapper; done when adapter timeouts and exceptions are captured as partial/error findings without crashing the investigation
- [x] P4.07 Implement Discovery Ranking scoring engine in `packages/ranking`; done when formula $S = w_s S_s + w_i S_i + w_o S_o + w_a S_a + w_c S_c$ calculates scores from externalized weight configs
- [x] P4.08 Implement evidence confidence gating filter in `packages/ranking`; done when relationships with confidence below threshold are gated from inclusion
- [x] P4.09 Build unit test suite for `packages/ranking`; done when tests verify weight normalizations, score calculations, edge cases, and confidence threshold gates
- [x] P4.10 Implement seeded demo investigation scenario; done when runner executes an excavation producing 1 artist, 1 alias, 3 releases, 2 labels, 5 connected artists, and evidence on every relationship
- [ ] P4.11 Execute investigation runner integration tests and verify demo graph outputs; done when integration tests pass and demo graph state matches required topology (Phase 4 Stop-Point)

## Phase 5 — Frontend Interface (R0.4 + R0.5 UI)

- [x] P5.01 Implement shared UI shell and layout in `apps/web`; done when dark theme underground aesthetic, accessible contrast, header navigation, and global `[DEMO]` badge are rendered
- [x] P5.02 Implement API route handlers in `apps/web`; done when `/api/investigations`, `/api/graph`, and `/api/vault` serve mock and database entities with typed responses
- [ ] P5.03 Build Screen A (Excavation Dashboard); done when search bar, recent excavations list, trending discoveries, and alias ticker render with responsive layout
- [x] P5.04 Build Screen B (Investigation Configuration Panel); done when starting entity selector, depth slider (0–5), engine checkboxes, autonomy mode toggle, and budget inputs function properly
- [x] P5.05 Build Screen B (Investigation Live Progress Monitor); done when real-time state progress, task counters, and interactive pause/resume/cancel controls update and dispatch actions
- [x] P5.06 Implement Cytoscape graph serialization and adapter in `packages/graph`; done when domain entities and relationships map to Cytoscape elements with typed metadata
- [x] P5.07 Build Screen C (Interactive Cytoscape Discovery Graph Canvas); done when visual node styles for Artists, Aliases, Releases, and Labels and typed directed edges render interactively
- [x] P5.08 Build Provenance Inspector drawer in Screen C; done when clicking an edge displays confidence score, assertion status, source links, and atomic evidence snippets
- [x] P5.09 Implement "Launch Excavation From Here" interaction in Screen C; done when clicking a node opens investigation config pre-populated with that node as starting entity
- [x] P5.10 Build Accessible Relationship Table dual-view (`RelationshipTable`) in Screen C; done when semantic ARIA table, keyboard navigation, and `Alt + V` toggle allow complete non-canvas exploration
- [x] P5.11 Build Screen D (Discovery Vault Collection Manager); done when bookmarked artists, releases, and saved subgraphs are listed with collection management actions
- [x] P5.12 Build Discovery Breakdown score card in Screen D; done when card displays composite score $S$, metric components ($S_s, S_i, S_o, S_a, S_c$), evidence snippet, and source links
- [ ] P5.13 Execute frontend component tests and accessibility audits; done when component tests pass and contrast, keyboard navigation, and screen-reader semantics are verified (Phase 5 Stop-Point)

## Phase 6 — Acceptance and Release Freeze

- [x] P6.01 Implement automated acceptance test for Criterion 1 (Unicode identity preservation); done when test verifies non-destructive storage of symbols, RTL, Zalgo, and emojis
- [ ] P6.02 Implement automated acceptance test for Criterion 2 (Multiple aliases); done when test verifies reversible linking of multiple aliases to canonical artist records
- [x] P6.03 Implement automated acceptance test for Criterion 3 (Artist name collision handling); done when test verifies homoglyphic collision detection without identity collapse
- [x] P6.04 Implement automated acceptance test for Criterion 4 (Relationship persistence); done when test verifies typed foreign key endpoints and audit trail persistence
- [x] P6.05 Implement automated acceptance test for Criterion 5 (Source provenance traceability); done when test verifies bidirectional link between relationship, evidence, and source record
- [x] P6.06 Implement automated acceptance test for Criterion 6 (Graph rendering); done when test verifies Cytoscape serialization and accessible table projection
- [ ] P6.07 Implement automated acceptance test for Criterion 7 (Investigation state management); done when test verifies FSM state transitions, persistence, and pause/resume lifecycle
- [x] P6.08 Implement automated acceptance test for Criterion 8 (Mock adapter contract compliance); done when test verifies all mock adapters satisfy contract test harness
- [x] P6.09 Verify the Playwright demo excavation from dashboard to graph and vault. The cited CI run passed [the browser workflow](apps/web/e2e/excavation.spec.ts).
- [x] P6.10 Execute workspace-wide TypeScript typechecking (Criterion 9); done when `pnpm typecheck` succeeds across all packages and apps with zero errors
- [x] P6.11 Execute full production workspace build (Criterion 10); done when `pnpm build` completes successfully with zero errors
- [x] P6.12 Publish the [verification report](docs/R0_COMPLETION_REPORT.md), including test scope and the proposed next identity milestone. Release approval and freeze remain open.
