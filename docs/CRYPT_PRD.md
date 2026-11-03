# CRYPT Product Requirements Document (PRD) — Release R0 & Beyond

**Document Version:** 1.0.1  
**Project:** CRYPT — Open-source Underground Music Discovery & Research Platform  
**Target Release:** R0 (Foundation & Discovery Core)  
**Status:** Approved for Implementation (Phase 0)  
**Engineering Authority:** Lead Engineer  

---

## 1. Executive Summary & Vision

CRYPT is an open-source underground music discovery and research platform engineered to excavate, correlate, verify, and document obscure music, underground artists, cryptographic/symbolic identities, multi-alias producer networks, independent micro-labels, and disappearing web music.

Unlike commercial algorithmic streaming platforms whose objective is audience retention through familiarity and popularity bias, CRYPT operates as an **autonomous research instrument**. It prioritizes:
- **Obscurity and archival significance** over play counts.
- **Strict provenance and evidence** over black-box guesses.
- **Identity preservation** over lossy normalization.
- **Multi-source cross-referencing** over single-service reliance.

---

## 2. Specification Conflict & Refinement Register

As mandated by the engineering lead directive, the following matrix documents every point of divergence between the initial product definition (`docs/CRYPT_Product_Definition_v1_0_1.md`) and the refined R0 operational requirements. In all cases, the **Refined Contract** wins and constitutes the active build constraint.

| Area | Product Definition v1.0 | Prompt Refinement (Winning Constraint) | Architectural Resolution |
|---|---|---|---|
| **Provenance & Assertion Axes** | Conflated evidence confidence and relationship type; single `evidenceType` string on `SourceResult` (Sec 9). | **Two separate axes**: `Evidence.evidenceType` (`direct`, `indexed`, `archived`, `inferred`) measures *how obtained*; `Relationship.assertionStatus` (`verified`, `probable`, `similarity`, `hypothesis`) measures *trust level*. | Separate database models: `Evidence` and `Relationship`, connected via a many-to-many junction table `RelationshipEvidence`. |
| **Artist Merging & Identity Resolution** | "Entity resolution and manual confirmation" without clear immutability guarantees (Sec 14). | **Never destructively merge artists**. Identity links are claims with status, confidence (0-100), evidence, and reviewer (`system` \| `user`). Reversible linking with full history. | Artists remain distinct canonical records; alias/identity connections are modeled as explicit, reversible, bidirectional `Relationship` claims with audit logs. |
| **Ranking Vocabulary & Formula** | Listed "discoverability" and "scene connectivity" in text (Sec 3, FR-05) alongside $S = w_s S_s + w_i S_i + w_o S_o + w_a S_a + w_c S_c$. Evidence confidence ambiguously positioned. | **Standardized vocabulary**: $S_s$ (Sound similarity), $S_i$ (Identity uniqueness), $S_o$ (Obscurity, inverse popularity from multiple signals), $S_a$ (Archive significance), $S_c$ (Connection relevance). All normalized 0–100. Weights loaded from configuration. | Evidence confidence is strictly a **filter gate** (e.g. `minEvidenceConfidence = 60`), **never** a component additive to recommendation score $S$. |
| **Availability vs Adapter State** | Informal bullet points mixing release availability with HTTP/adapter error conditions (Sec 14). | **Strictly separated enums**: `AvailabilitySnapshot.state` (`not_found`, `not_indexed`, `unavailable`, `deleted`, `historically_archived`) vs `AdapterOutcome` (`success`, `partial`, `no_results`, `rate_limited`, `auth_required`, `temporarily_unavailable`, `unsupported`). | Domain status of external artifacts is decoupled from technical execution status of source adapters. |
| **Data Provenance & Origin Tagging** | Implicit seed data tagging mentioned only for simulated outputs (Sec 11, R0.5). | **Every entity has `dataOrigin` (`demo` \| `real`)** enforced at the database schema level and visibly badged throughout all UI screens. | Every table (`Artist`, `Release`, `Label`, `Investigation`, etc.) includes an indexed `dataOrigin` enum column; R0 seeds are strictly `demo`. |
| **Investigation Execution Lifecycle** | Informal states (running, pause, resume, cancel) without formal state-machine guards or dedup (Sec 3, FR-03). | **Formal state machine**: `queued` $\rightarrow$ `running` $\rightarrow$ `paused` $\rightarrow$ `awaiting_approval` $\rightarrow$ `completed` \| `failed` \| `cancelled`. Task dedup keys for idempotency. | Strict transition matrix enforced in `InvestigationEngine`. Hard budget limits: depth (0–5), `maxTasks`, `timeoutSeconds`, `maxRequests`. |
| **Platform Profiles vs Artists** | Noted distinction in Sec 8, but schema implications left open. | Platform profiles are distinct entities (`PlatformProfile`); one canonical artist may have many profiles, and one profile may have **ambiguous ownership**. | `PlatformProfile` holds external platform metadata and links optionally or many-to-one to `Artist`, with an ownership confidence score. |

---

## 3. Core Principles & Engineering Constraints

1. **Evidence Over Assumptions:** No factual link (collaborator, producer, label, alias) can exist in the CRYPT knowledge graph without at least one underlying `Evidence` record pointing to an observable `Source`.
2. **Identity Preservation (No Destructive Unicode Normalization):**
   - Store the user's raw input exactly as submitted (`rawName`).
   - Store the Unicode Canonical Decomposition followed by Canonical Composition (`nfcName`).
   - Store a case-folded search token (`caseFoldedKey`).
   - Store a Unicode Confusables Skeleton key (`skeletonKey`, per Unicode Technical Report #39) for detecting visual homoglyphs and collisions.
   - **Never overwrite raw values.**
3. **Deterministic Contracts First:** Zero LLM or autonomous AI orchestration libraries (e.g., LangChain, AutoGPT) in R0. Research orchestration is driven by deterministic directed execution graphs, state machines, and typed adapter contracts.
4. **Hermetic Local Isolation:** No real external network requests in R0. All source adapters are test doubles/mocks reading verifiable seed fixtures labeled `demo`.
5. **Fault Isolation:** Failure of any adapter (rate limited, network drop, parse error) must never crash or terminate an ongoing excavation.
6. **Configurable Ranking:** Weights $w_s, w_i, w_o, w_a, w_c$ must be dynamically supplied via configuration, not compiled constants.

---

## 4. User Personas & Scenarios

### Persona 1: Underground Music Archivist (Elena)
- **Goal:** Track down forgotten releases from defunct 2010s digital netlabels and verify if an elusive ambient producer is the same individual behind a modular synth side-project.
- **Interaction:** Seeds CRYPT with a Unicode artist handle (`⣾⣽⣻⢿`). Reviews identity claims, inspects evidence snippets, confirms alias linkage, and exports findings to a curated Vault collection.

### Persona 2: Independent DJ & Selector (Marcus)
- **Goal:** Discover deep connection paths starting from a known underground producer to find obscure collaborators, remixes, and micro-label compilations with high obscurity ($S_o$) and archive significance ($S_a$).
- **Interaction:** Sets investigation depth to 2 with semi-autonomous approval mode. Visually explores the Cytoscape discovery graph, filtering edges by verified evidence.

---

## 5. Functional Requirements (FR)

### FR-01: Multi-Source Entity Ingestion
- Accepts raw string inputs (Unicode symbols, Cyrillic, fullwidth, Arabic/Hebrew RTL, emoji).
- Resolves input deterministically into search keys: `rawName`, `nfcName`, `caseFoldedKey`, and `skeletonKey`.
- Distinguishes platform profile URLs (Spotify, SoundCloud, Bandcamp, MusicBrainz, Discogs) from canonical names.

### FR-02: Identity & Reversible Alias Resolution
- Supports multiple aliases for a single artist without merging records destructively.
- Represents alias links as explicit `Relationship` records (`relationshipType = ALIAS_OF`) with `assertionStatus`, confidence score (0–100), evidence references, and reviewer attribution (`system` | `user`).
- Flags potential name collisions using `skeletonKey` matches when underlying platform profiles diverge.

### FR-03: Investigation State Machine & Execution Budgeting
- State transitions: `queued` $\rightarrow$ `running` $\rightarrow$ `paused` $\rightarrow$ `awaiting_approval` $\rightarrow$ `completed` | `failed` | `cancelled`.
- Budget enforcement:
  - Max depth: 0 to 5.
  - Max tasks per investigation.
  - Execution timeout in seconds.
  - Maximum requests / mock queries.
- Idempotent execution using task deduplication keys: `hash(engineName + entityType + entityId + depth)`.

### FR-04: Independent Research Engines (Adapters)
Standardized adapter contracts supporting:
- `Identity Hunter`: Discovers Unicode variants, homoglyphs, and handle cross-references.
- `Alias Hunter`: Identifies production pseudonyms and historical names.
- `Sound Hunter`: Evaluates sound similarity metrics ($S_s$).
- `Label Hunter`: Extracts label rosters, catalog IDs, and compilation links.
- `Scene Hunter`: Maps regional underground collectives.
- `Archive Hunter`: Queries historical archives and dead netlabels.
- `Lost Media Hunter`: Evaluates `AvailabilitySnapshot.state`.
- `Cross-Platform Hunter`: Discovers accounts across distinct platforms.

### FR-05: Discovery Ranking & Gating
- Composite recommendation score calculated dynamically:
  $$S = w_s S_s + w_i S_i + w_o S_o + w_a S_a + w_c S_c$$
  where all metrics are normalized to $[0, 100]$ and $\sum w = 1.0$.
- Evidence Confidence ($C_e \in [0, 100]$) acts as a strict threshold filter (gate) before ranking is evaluated:
  $$\text{Eligible}(r) \iff C_e(r) \ge \text{threshold}_{\text{min}}$$

### FR-06: Provenance & Evidence Tracking
- Every factual relationship stores many-to-many links to `Evidence`.
- Evidence records store `evidenceType`, `observedAt`, `retrievedAt`, `sourceUri`, and raw extracted snippets.
- Distinguishes between acquisition type (`evidenceType`) and veracity (`assertionStatus`).

### FR-07: Interactive Discovery Graph
- Cytoscape.js canvas rendering nodes (Artists, Releases, Labels, Profiles) and directed edges (Relationships).
- Edge click opens detailed Provenance Inspector showing attached Evidence, assertion status, and confidence score.
- Node click offers contextual actions: "Launch Investigation From Here" or "Add to Discovery Vault".

### FR-08: Discovery Vault
- User can save discoveries to organized `VaultCollection` sets.
- Retains full snapshot of discovery scores ($S, S_s, S_i, S_o, S_a, S_c$), connected evidence, and platform links.
- Clearly displays the `DEMO` badge for all synthetic R0 records.

---

## 6. Non-Functional Requirements (NFR)

- **Determinism & Testability:** All mock research tasks produce 100% deterministic outputs given identical seeds.
- **Accessibility:** Minimum WCAG 2.1 AA contrast ratios, full keyboard tab navigation for graph controls and modal inspectors.
- **Performance:** Graph canvas renders up to 500 nodes and 1,000 edges at $\ge 60\text{ fps}$. In-process investigation pipeline completes 50 tasks in $< 1,500\text{ ms}$.
- **Fault Tolerance:** If a research task throws an exception or returns `rate_limited` / `temporarily_unavailable`, the runner records the outcome on the task log, continues peer tasks, and sets investigation to `completed` or `partial`.
- **Portability:** Single `docker compose up` brings up PostgreSQL and Redis. Zero unpinned global OS dependencies.

---

## 7. Scope Boundaries: Non-Goals for R0

The following capabilities are strictly out of scope for R0:
1. Audio streaming, hosting audio files, or downloading audio binaries.
2. Circumventing login paywalls, CAPTCHAs, or anti-scraping systems.
3. Live HTTP network queries to external APIs.
4. Machine learning / LLM orchestration frameworks.
5. Social networking features (user follow, likes, comments).
6. Destruction or lossy conversion of any user-entered Unicode text.
