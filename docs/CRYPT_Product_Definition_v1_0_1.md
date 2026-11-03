# CRYPT

## Product Definition & Engineering Blueprint

**Version:** 1.0  
**Project Type:** Open-source Underground Music Discovery & Research Platform  
**Status:** Product definition established · R0 not started

**Tagline:** Discover what algorithms overlook.

---

# 1. Product Vision

## 1.1 What is CRYPT?

CRYPT is an open-source underground music discovery and research platform designed to discover, investigate, connect and document obscure music, underground artists, cryptic identities, alternative aliases, independent releases and forgotten internet music.

The platform combines autonomous research, multi-source music discovery, identity resolution, relationship mapping and historical music exploration.

Unlike conventional recommendation systems that primarily suggest music based on listening similarity and popularity, CRYPT actively investigates the internet to uncover music that conventional discovery systems miss.

## 1.2 The Problem

Existing music discovery systems have several limitations:

- Artists with unusual or unsearchable names are difficult to discover.
- Producers operating under multiple aliases are often disconnected.
- Independent artists with limited streaming presence remain undiscovered.
- Releases distributed through small independent labels are difficult to find.
- Underground music communities are fragmented across platforms.
- Abandoned netlabels and historical releases are poorly represented.
- Music that disappears from its original distribution platform becomes difficult to trace.
- Recommendation algorithms tend to reinforce existing listening patterns.

## 1.3 The Solution

CRYPT investigates music ecosystems through multiple independent discovery engines.

A user provides an artist, track, album, playlist or unusual artist identity.

CRYPT then:

1. Identifies the artist and associated identities.
2. Investigates releases and discography.
3. Searches for labels and collectives.
4. Finds collaborations and contributors.
5. Explores connected artists.
6. Searches underground platforms and archives.
7. Identifies potentially forgotten releases.
8. Ranks discoveries based on multiple dimensions.
9. Presents findings with evidence and source links.
10. Builds an interactive network of discovered connections.

**Core philosophy:**

Spotify asks: What else might you enjoy listening to?

CRYPT asks: What else exists around this artist that you haven't discovered yet?

---

# 2. Product Principles

These are engineering constraints, not just design principles.

| Principle                   | Requirement                            |
| --------------------------- | -------------------------------------- |
| Discovery over popularity   | Popularity must not dominate ranking   |
| Evidence over assumptions   | Factual connections require provenance |
| Identity preservation       | Preserve original names and Unicode    |
| Multi-source architecture   | No single platform dependency          |
| Autonomous but controllable | Users control excavation depth         |
| Archive-aware               | Preserve historical metadata           |
| Open ecosystem              | Support community-built adapters       |
| Transparent intelligence    | Explain every recommendation           |

CRYPT must distinguish between verified facts, probable identity matches, algorithmic similarities and unverified hypotheses.

An obscure name does not automatically make an artist underground. A dead link does not automatically prove a release is lost.

---

# 3. Functional Requirements

## FR-01: Multi-Source Input

Users should be able to initiate investigations using:

- Artist names, including Unicode and unusual symbols.
- Spotify artist URLs.
- Spotify album URLs.
- Spotify track URLs.
- Spotify playlist URLs.
- SoundCloud profile and track URLs.
- Bandcamp artist and release URLs.
- MusicBrainz identifiers.
- Discogs identifiers.
- Manually supplied URLs.
- Previously saved CRYPT discoveries.

The system must preserve the original input and resolve it into one or more research entities.

## FR-02: Identity Resolution

CRYPT must support:

- Multiple aliases belonging to one artist.
- Different spellings and Unicode representations.
- Artist collaborations and group projects.
- Name collisions between unrelated artists.
- Historical identities and abandoned aliases.
- Uncertain identity relationships.

A Unicode artist name must never be destructively converted to ASCII.

Each identity match should have a confidence score and supporting evidence.

## FR-03: Autonomous Excavation

The system must independently execute multi-step research plans.

### Excavation depth

| Level | Investigation scope                          |
| ----- | -------------------------------------------- |
| 0     | Original artist only                         |
| 1     | Direct releases, aliases and labels          |
| 2     | Collaborators and label artists              |
| 3     | Second-degree relationships and compilations |
| 4     | Historical releases and archive research     |
| 5     | Deep exploration across connected scenes     |

### Autonomy modes

**Fully Autonomous**

- Executes research without continuous user intervention.
- Follows connections automatically.
- Respects configured depth and research budgets.

**Semi-Autonomous**

- Presents discoveries for user approval.
- Allows the user to choose which branches to explore.
- Supports manually directed investigation.

Both modes must support pausing, resuming, cancellation and inspection.

## FR-04: Independent Discovery Engines

Each engine must operate independently and return standardized findings.

| Engine                | Responsibility                                 |
| --------------------- | ---------------------------------------------- |
| Identity Hunter       | Unicode, symbols and unusual artist identities |
| Alias Hunter          | Alternate artist identities                    |
| Sound Hunter          | Audio and production similarity                |
| Label Hunter          | Labels, collectives and compilations           |
| Scene Hunter          | Connected underground communities              |
| Archive Hunter        | Historical catalogs and defunct netlabels      |
| Lost Media Hunter     | Historical availability and missing releases   |
| Cross-Platform Hunter | Finds artist presence across services          |

All engines contribute to a shared discovery system and knowledge graph.

## FR-05: Discovery Ranking

CRYPT must calculate separate discovery dimensions:

- Sound similarity.
- Identity uniqueness.
- Discoverability.
- Archive significance.
- Scene connectivity.
- Evidence confidence.

Initial configurable ranking formula:

`S = wsSs + wiSi + woSo + waSa + wcSc`

Where:

- `Ss` = Sound similarity.
- `Si` = Identity uniqueness.
- `So` = Obscurity.
- `Sa` = Archive significance.
- `Sc` = Connection relevance.

All discovery scores should be normalized to 0–100.

Evidence confidence must remain separate from the recommendation score.

The ranking model must be configurable rather than permanently hardcoded.

## FR-06: Research Provenance

Every discovery must record:

1. Where it was found.
2. Which source supports it.
3. Why it was recommended.
4. Whether the information is verified or inferred.
5. When the source was last checked.

Every factual relationship must be traceable to evidence.

## FR-07: Discovery Vault

Users should be able to:

- Save artists, albums and releases.
- Create personal excavation collections.
- Bookmark interesting connections.
- Export findings.
- Track investigated and unexplored branches.
- Import discoveries into personal listening workflows.

## FR-08: Interactive Knowledge Graph

The graph must display:

- Artists.
- Aliases.
- Releases.
- Labels.
- Compilations.
- Collaborations.
- Scenes.
- Archive records.

Every node should open a detailed entity view.

Every edge must contain a relationship type and evidence source.

---

# 4. Non-Functional Requirements

| Category        | Requirement                                        |
| --------------- | -------------------------------------------------- |
| Reliability     | Failed source adapters cannot crash investigations |
| Performance     | Caching and asynchronous research                  |
| Scalability     | Independent background research workers            |
| Security        | OAuth token protection                             |
| Privacy         | User-owned vaults and configurable sharing         |
| Accessibility   | Keyboard navigation and readable contrast          |
| Maintainability | Modular source adapters                            |
| Observability   | Logs, retries, task status and error tracking      |
| Portability     | Docker-based local development                     |
| Open source     | Documented APIs and contribution process           |

## Out of Scope for Initial Release

- Building a streaming service.
- Hosting copyrighted music files.
- Circumventing authentication or platform restrictions.
- Automatically downloading deleted copyrighted releases.
- Social networking and messaging.
- Training a proprietary music foundation model.
- Claiming complete recovery of lost music.

---

# 5. Product Interface

The platform should combine an underground music archive, research terminal and interactive discovery map.

## Screen A: Excavation Dashboard

Main features:

- Search bar for artists, songs and playlists.
- Recent excavations.
- Trending underground discoveries.
- Recently surfaced aliases.
- New archived releases.
- Investigation progress.

## Screen B: Discovery Graph

Interactive relationship visualization showing:

- Artists connected through labels.
- Aliases connected to original identities.
- Releases connected to compilations.
- Collaborators connected to other scenes.

Users can click any node and launch another investigation.

## Screen C: Discovery Vault

Each discovery receives a record containing:

- Original artist name.
- Alternate identities.
- Release catalog.
- Discovery source.
- Direct links.
- Discovery confidence.
- Explanation of why CRYPT recommended it.

## Screen D: Investigation Interface

Users can configure:

- Starting artist or release.
- Investigation depth.
- Discovery engines.
- Autonomy mode.
- Research budget.
- Approval requirements.

---

# 6. System Architecture

## 6.1 Architectural Approach

Start with a modular monolith and independent background workers.

Do not introduce microservices until actual scale and workload justify them.

## 6.2 Architecture Layers

### Presentation Layer

- Next.js
- React
- TypeScript
- Tailwind CSS
- Cytoscape.js

Responsibilities:

- Dashboard.
- Search.
- Investigation interface.
- Discovery graph.
- Vault.

### Application API

- Authentication.
- Investigation management.
- Vault operations.
- Graph queries.
- User settings.

### Research Orchestration Layer

Components:

- Research planner.
- Task scheduler.
- Excavation depth controller.
- Approval gates.
- Deduplication.
- Discovery ranking.

### Research Worker Pool

Independent workers:

- Identity researcher.
- Sound researcher.
- Label researcher.
- Scene researcher.
- Archive researcher.
- Cross-platform researcher.

### Source Adapter Layer

- Spotify.
- Bandcamp.
- SoundCloud.
- MusicBrainz.
- Discogs.
- Internet Archive.
- Wayback Machine.
- General web search.

### Storage Layer

PostgreSQL:

- Artists.
- Aliases.
- Releases.
- Relationships.
- Sources.
- Investigations.
- Findings.

Redis:

- Background queues.
- Job state.
- Caching.
- Rate limiting.

---

# 7. Recommended Technology Stack

| Component             | Technology                       |
| --------------------- | -------------------------------- |
| Frontend              | Next.js + React + TypeScript     |
| Styling               | Tailwind CSS                     |
| Graph Visualization   | Cytoscape.js                     |
| Backend               | Next.js route handlers initially |
| Database              | PostgreSQL                       |
| ORM                   | Prisma                           |
| Background Jobs       | Redis + BullMQ                   |
| Validation            | Zod                              |
| Testing               | Vitest + Playwright              |
| Deployment            | Vercel + worker hosting          |
| Local Development     | Docker Compose                   |
| Future Audio Analysis | Essentia / librosa               |
| Future Vector Search  | pgvector                         |

Potential later additions include a dedicated graph database if PostgreSQL graph queries become a bottleneck.

---

# 8. Core Domain Model

Initial entities:

| Entity               | Purpose                                      |
| -------------------- | -------------------------------------------- |
| Artist               | Canonical artist record                      |
| Alias                | Alternate or published identity              |
| Release              | Album, EP, single or compilation             |
| Track                | Individual track metadata                    |
| Label                | Record label or collective                   |
| PlatformProfile      | Source-specific artist profile               |
| Source               | Evidence and origin of information           |
| Relationship         | Typed connections between entities           |
| Investigation        | Excavation session                           |
| Finding              | Research result                              |
| VaultCollection      | User-owned collection                        |
| AvailabilitySnapshot | Historical/current availability observations |

Important distinction:

A platform-specific artist profile is not the same as a canonical artist.

Multiple profiles may belong to one artist, and one profile may have ambiguous ownership.

---

# 9. Source Integration Strategy

| Source           | Purpose                                     | Integration                                |
| ---------------- | ------------------------------------------- | ------------------------------------------ |
| Spotify          | Mainstream identity and metadata            | Official API                               |
| MusicBrainz      | Artist identities and relationships         | Public API                                 |
| Discogs          | Releases, labels and credits                | API                                        |
| Bandcamp         | Independent releases and labels             | Permitted public discovery/indexing        |
| SoundCloud       | Profiles, uploads and repost connections    | Available APIs and public indexed metadata |
| Internet Archive | Historical collections                      | Archive APIs                               |
| Wayback Machine  | Historical web pages                        | CDX and archived snapshots                 |
| General Web      | Unknown aliases and underground connections | Search provider                            |

All source adapters must use standardized response contracts.

```ts
interface SourceResult<T> {
  source: string;
  sourceUrl: string;
  entityType: string;
  data: T;
  observedAt: string;
  retrievedAt: string;
  confidence: number;
  evidenceType: "direct" | "indexed" | "archived" | "inferred";
}
```

Each adapter must support:

- Success.
- Partial success.
- No results.
- Rate limited.
- Authentication required.
- Temporarily unavailable.
- Unsupported.

An individual source failure must not terminate the entire investigation.

---

# 10. Autonomous Excavation Workflow

Example investigation:

Input: A cryptic Unicode artist identity.

1. Resolve the original identity.
2. Find associated platform profiles.
3. Discover alternate aliases.
4. Identify releases.
5. Discover associated labels.
6. Find other artists on those labels.
7. Investigate compilation contributors.
8. Follow collaborations.
9. Explore second-degree relationships.
10. Investigate archived releases.
11. Rank the discoveries.
12. Generate a visual relationship graph.
13. Save findings to the vault.

Every connection must have supporting source evidence.

The system must prevent endless excavation through configurable depth, task limits, timeouts and research budgets.

---

# 11. R0 — Foundation & Discovery Core

## Objective

Build a working CRYPT application shell with a validated domain model, seed-based investigations, graph visualization and mock research adapters.

No real external integrations are required in R0.

## R0.1 — Repository Foundation

- Initialize Next.js with TypeScript.
- Configure Tailwind CSS.
- Configure ESLint and Prettier.
- Set up Vitest and Playwright.
- Configure PostgreSQL and Prisma.
- Establish environment validation.
- Create modular folder structure.

## R0.2 — Domain Architecture

Implement:

- Artist.
- Alias.
- Release.
- Track.
- Label.
- PlatformProfile.
- Source.
- Relationship.
- Investigation.
- Finding.

Create database migrations and seed data.

## R0.3 — Research Contracts

Create typed interfaces for:

- Source adapters.
- Investigation workers.
- Research tasks.
- Findings.
- Confidence scores.
- Relationship evidence.
- Discovery rankings.

All research engines must implement the same contract.

## R0.4 — Frontend Foundation

Build four screens:

1. Dashboard.
2. Excavation interface.
3. Interactive graph.
4. Discovery Vault.

## R0.5 — First Functional Investigation

Implement a simulated investigation using clearly marked seed data.

Example:

Input: CRYPT's Unicode artist.

Expected output:

- One artist entity.
- Its alternate identity.
- Three related releases.
- Two label connections.
- Five connected artists.
- Evidence attached to each relationship.
- Interactive graph rendering.

All simulated findings must be explicitly labeled as demo data.

## R0 Acceptance Criteria

| Test                           | Expected Result |
| ------------------------------ | --------------- |
| Unicode identity preservation  | Pass            |
| Multiple aliases               | Pass            |
| Artist name collision handling | Pass            |
| Relationship persistence       | Pass            |
| Source provenance              | Pass            |
| Graph rendering                | Pass            |
| Investigation state management | Pass            |
| Mock adapter contract          | Pass            |
| TypeScript typecheck           | Zero errors     |
| Production build               | Successful      |

---

# 12. Development Roadmap

| Milestone | Focus                    | Expected Outcome                               |
| --------- | ------------------------ | ---------------------------------------------- |
| R0        | Foundation               | Functional application and domain model        |
| R1        | Identity Engine          | Real artist and alias resolution               |
| R2        | Source Integrations      | Spotify, MusicBrainz, Discogs and web research |
| R3        | Excavation Engine        | Autonomous multi-step investigations           |
| R4        | Underground Intelligence | Label, scene and archive discovery             |
| R5        | Sound Intelligence       | Audio features and similarity                  |
| R6        | Discovery Graph          | Advanced graph exploration                     |
| R7        | Open-Source Release      | Documentation and public deployment            |

The sequence is intentional. Reliable identity resolution and provenance must come before unrestricted autonomous exploration.

---

# 13. Open-Source Strategy

## Proposed Repository Structure

```text
crypt/
├── apps/
│   └── web/
├── packages/
│   ├── core/
│   ├── domain/
│   ├── database/
│   ├── discovery/
│   ├── ranking/
│   ├── graph/
│   └── source-adapters/
├── workers/
│   ├── identity/
│   ├── labels/
│   ├── archives/
│   └── excavation/
├── docs/
│   ├── architecture/
│   ├── api/
│   ├── adapters/
│   └── contributing/
├── prisma/
├── tests/
└── docker-compose.yml
```

## Licensing

Recommended:

- AGPL-3.0 for the main application.
- Separate licenses for third-party integrations where necessary.
- No redistribution of copyrighted music without permission.
- Clear attribution and provenance for externally sourced metadata.

The community should eventually be able to contribute new research engines and source adapters without modifying the central orchestration system.

---

# 14. Risks and Engineering Safeguards

| Risk                   | Mitigation                                      |
| ---------------------- | ----------------------------------------------- |
| Duplicate artists      | Entity resolution and manual confirmation       |
| False alias matches    | Confidence thresholds and evidence              |
| API restrictions       | Independent adapters and graceful degradation   |
| Search noise           | Multi-stage candidate filtering                 |
| Endless excavation     | Depth, budget and task limits                   |
| Broken archive links   | Availability snapshots and historical URLs      |
| Hallucinated findings  | Source-backed claims only                       |
| Excessive API requests | Caching, rate limits and deduplication          |
| Copyright concerns     | Metadata-first architecture and permitted links |

CRYPT must distinguish between:

- Not found.
- Not indexed.
- Unavailable.
- Deleted.
- Historically archived.

These are different states and must never be treated interchangeably.

---

# 15. Success Metrics

CRYPT should not be measured simply by the number of recommendations it produces.

Important metrics:

- Percentage of discoveries supported by independent sources.
- Number of correctly resolved alternate identities.
- Number of useful new artists discovered per excavation.
- Percentage of recommendations leading to playable or documented releases.
- Number of previously unknown label and scene connections.
- Rate of false-positive identity matches.
- Coverage of historical and inactive music catalogs.

**Primary success criterion:**

Can someone start with one obscure artist and discover an entire music ecosystem they didn't know existed?

If yes, CRYPT is doing its job.

---

# 16. Immediate Execution Plan

1. Finalize the product specification.
2. Create architecture and domain model documents.
3. Establish the database schema.
4. Initialize the repository.
5. Implement the R0 application shell.
6. Build the simulated excavation.
7. Validate graph and identity architecture.
8. Freeze R0 before introducing real external integrations.

Do not start with an AI orchestration framework.

Build deterministic research contracts first, then introduce intelligence where it adds genuine value.

---

# 17. Product Identity

## CRYPT

**An open-source underground music discovery engine.**

Three central pillars:

### Identity

Who is behind the strange names?

### Discovery

What connections have we not explored?

### Preservation

What music is disappearing from the internet?

**Final Product Philosophy:**

CRYPT should never become another algorithm that traps people in a recommendation bubble.

It should encourage exploration, unexpected connections and genuinely independent discovery.

The objective is not simply to recommend music.

It is to discover things that conventional discovery systems overlook.

---

# PROJECT STATUS

- Product direction: Defined.
- Functional requirements: Defined.
- Architecture: Proposed.
- Domain model: Proposed.
- Source integration strategy: Proposed.
- R0 implementation: Not started.
- External integrations: Not started.
- Open-source release: Planned.

## Next Deliverables

- CRYPT_PRD.md
- CRYPT_ARCHITECTURE.md
- CRYPT_DOMAIN_MODEL.md

These documents will become the engineering source of truth for implementation.
