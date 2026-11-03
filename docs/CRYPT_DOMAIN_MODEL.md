# CRYPT Domain Model & Persistence Specification — Release R0

**Version:** 1.0.0  
**Status:** Approved for Implementation (Phase 0)  
**ORM Target:** Prisma 5+ with PostgreSQL 16  

---

## 1. Domain Entities & Core Responsibilities

| Entity | Primary Responsibility | Data Origin Enforced |
|---|---|---|
| **Artist** | Canonical artist identity record; preserves raw name, NFC normalized string, case-folded search token, and confusables skeleton key. | Yes (`demo` \| `real`) |
| **Alias** | Secondary or historical performance identity associated with an artist. Linked reversibly. | Yes (`demo` \| `real`) |
| **Release** | Audio release entity (album, EP, single, compilation, white label). | Yes (`demo` \| `real`) |
| **Track** | Individual track metadata linked to a Release. | Yes (`demo` \| `real`) |
| **Label** | Record label, micro-imprint, collective, or netlabel. | Yes (`demo` \| `real`) |
| **PlatformProfile** | Platform-specific account (e.g. Bandcamp, SoundCloud, Spotify, Discogs). May have ambiguous ownership or link to multiple entities. | Yes (`demo` \| `real`) |
| **Source** | Origin entity or archive repository from which facts were gathered (e.g., Discogs dump, Wayback snapshot). | Yes (`demo` \| `real`) |
| **Evidence** | Discrete atomic proof item extracted from a Source. Records `evidenceType`, snippet, and timestamps. | Yes (`demo` \| `real`) |
| **Relationship** | Typed, directed edge between any two entities. Stores `assertionStatus`, confidence, reviewer, and reversibility flags. | Yes (`demo` \| `real`) |
| **RelationshipEvidence** | Many-to-many junction table connecting a `Relationship` to supporting `Evidence` records. | Yes (`demo` \| `real`) |
| **Investigation** | Excavation session tracking state machine status, autonomy mode, depth budget, and metrics. | Yes (`demo` \| `real`) |
| **InvestigationTask** | Idempotent sub-task within an investigation, uniquely identified by a SHA-256 deduplication key. | Yes (`demo` \| `real`) |
| **Finding** | Standardized research discovery generated during an investigation, with normalized ranking scores. | Yes (`demo` \| `real`) |
| **AvailabilitySnapshot** | Observation of current/historical web accessibility and preservation state for a release or track. | Yes (`demo` \| `real`) |
| **VaultCollection** | User-curated preservation set containing bookmarked artists, releases, and network subgraphs. | Yes (`demo` \| `real`) |
| **VaultItem** | Junction record binding an entity or discovery finding into a VaultCollection. | Yes (`demo` \| `real`) |

---

## 2. Key Refinements & Structural Axioms

### 2.1 The Two Separate Axes: Evidence Type vs Assertion Status
To prevent conflating *how information was obtained* with *how much we trust it*, the domain model decouples these into two orthogonal dimensions:

1. **`EvidenceType` (Provenance - How it was obtained):**
   - `direct`: Explicit primary documentation (e.g., liner notes, official artist website, direct bandcamp bio).
   - `indexed`: Secondary catalog or platform database entry (e.g., MusicBrainz relationship, Discogs credit).
   - `archived`: Historical snapshot (e.g., Wayback Machine snapshot of defunct netlabel page, Usenet post).
   - `inferred`: Algorithmic, graph-traversal, or heuristic deduction (e.g., shared rare email address in whois, high audio feature correlation).

2. **`AssertionStatus` (Epistemology - How much it is trusted):**
   - `verified`: Ground truth confirmed by multi-source evidence or manual review.
   - `probable`: High statistical or corroborated likelihood, pending formal proof.
   - `similarity`: Sonic, stylistic, or thematic connection without claiming identity identity.
   - `hypothesis`: Speculative or unverified connection proposed by autonomous engine.

### 2.2 Reversible Non-Destructive Identity Links
Artists are **never** destructively merged or deleted when an alias or shared identity is confirmed.
- `Artist` records retain their unique canonical IDs.
- Identity connections are stored in `Relationship` with `relationshipType = "ALIAS_OF"` or `"SAME_PERSON_AS"`.
- Relationships track `reviewer` (`system` | `user`), `confidence` ($0 \dots 100$), and `isReversed` (boolean).
- If a link is disputed or overturned, the relationship is marked inactive (`status = "revoked"` or deleted), preserving full audit history.

### 2.3 Unicode Representation & Homoglyph Collision Detection
Every textual entity (Artist, Alias, Label) stores four distinct representations:
1. `rawName`: The exact byte sequence provided by user or upstream source (preserves RTL, combining characters, zero-width characters, emojis).
2. `nfcName`: Unicode Standard Annex #15 Normalization Form C (canonical decomposition + canonical composition).
3. `caseFoldedKey`: Lowercase, whitespace-collapsed, case-folded key for case-insensitive search.
4. `skeletonKey`: Unicode Technical Report #39 Confusables Skeleton for homoglyph detection and collision analysis (e.g. Cyrillic `а` vs Latin `a`).

---

## 3. Entity-Relationship Diagram (Mermaid)

```mermaid
erDiagram
    Artist ||--o{ Alias : "has aliases"
    Artist ||--o{ PlatformProfile : "linked profiles"
    Artist ||--o{ Release : "primary artist"
    Artist ||--o{ Relationship : "source / target entity"
    
    Release ||--o{ Track : "contains"
    Release }o--o| Label : "released by"
    Release ||--o{ AvailabilitySnapshot : "has availability records"
    Release ||--o{ Relationship : "source / target entity"
    
    Label ||--o{ Relationship : "source / target entity"
    
    Source ||--o{ Evidence : "yields"
    
    Relationship ||--o{ RelationshipEvidence : "substantiated by"
    Evidence ||--o{ RelationshipEvidence : "supports"
    
    Investigation ||--o{ InvestigationTask : "executes"
    Investigation ||--o{ Finding : "produces"
    
    Finding ||--o| Relationship : "references connection"
    Finding }o--o| Artist : "discovers artist"
    Finding }o--o| Release : "discovers release"
    
    VaultCollection ||--o{ VaultItem : "curates"
    VaultItem }o--o| Artist : "books artist"
    VaultItem }o--o| Release : "books release"
    VaultItem }o--o| Finding : "books finding"
```

---

## 4. Prisma Schema Draft

```prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client-js"
}

enum DataOrigin {
  demo
  real
}

enum EvidenceType {
  direct
  indexed
  archived
  inferred
}

enum AssertionStatus {
  verified
  probable
  similarity
  hypothesis
}

enum ReviewerType {
  system
  user
}

enum AvailabilityState {
  not_found
  not_indexed
  unavailable
  deleted
  historically_archived
}

enum InvestigationState {
  queued
  running
  paused
  awaiting_approval
  completed
  failed
  cancelled
}

enum AutonomyMode {
  fully_autonomous
  semi_autonomous
}

enum TaskState {
  pending
  running
  completed
  failed
  skipped
}

model Artist {
  id              String             @id @default(uuid())
  dataOrigin      DataOrigin         @default(demo)
  rawName         String
  nfcName         String
  caseFoldedKey   String
  skeletonKey     String
  bio             String?
  country         String?
  foundedYear     Int?
  createdAt       DateTime           @default(now())
  updatedAt       DateTime           @updatedAt

  aliases         Alias[]
  platformProfiles PlatformProfile[]
  releases        Release[]
  findings        Finding[]
  vaultItems      VaultItem[]

  @@index([nfcName])
  @@index([caseFoldedKey])
  @@index([skeletonKey])
  @@index([dataOrigin])
}

model Alias {
  id              String      @id @default(uuid())
  artistId        String
  dataOrigin      DataOrigin  @default(demo)
  rawName         String
  nfcName         String
  caseFoldedKey   String
  skeletonKey     String
  contextNote     String?
  createdAt       DateTime    @default(now())
  updatedAt       DateTime    @updatedAt

  artist          Artist      @relation(fields: [artistId], references: [id], onDelete: Cascade)

  @@index([artistId])
  @@index([caseFoldedKey])
  @@index([skeletonKey])
}

model Label {
  id              String      @id @default(uuid())
  dataOrigin      DataOrigin  @default(demo)
  rawName         String
  nfcName         String
  caseFoldedKey   String
  country         String?
  websiteUrl      String?
  status          String?     // e.g. "active", "defunct", "dormant"
  createdAt       DateTime    @default(now())
  updatedAt       DateTime    @updatedAt

  releases        Release[]

  @@index([caseFoldedKey])
  @@index([dataOrigin])
}

model Release {
  id              String                 @id @default(uuid())
  artistId        String
  labelId         String?
  dataOrigin      DataOrigin             @default(demo)
  rawTitle        String
  nfcTitle        String
  releaseType     String                 // "album", "ep", "single", "compilation"
  catalogNumber   String?
  releaseYear     Int?
  releaseDate     String?
  createdAt       DateTime               @default(now())
  updatedAt       DateTime               @updatedAt

  artist          Artist                 @relation(fields: [artistId], references: [id], onDelete: Cascade)
  label           Label?                 @relation(fields: [labelId], references: [id], onDelete: SetNull)
  tracks          Track[]
  availability    AvailabilitySnapshot[]
  findings        Finding[]
  vaultItems      VaultItem[]

  @@index([artistId])
  @@index([labelId])
  @@index([dataOrigin])
}

model Track {
  id              String      @id @default(uuid())
  releaseId       String
  dataOrigin      DataOrigin  @default(demo)
  rawTitle        String
  nfcTitle        String
  trackNumber     Int?
  durationSeconds Int?
  isrc            String?
  createdAt       DateTime    @default(now())
  updatedAt       DateTime    @updatedAt

  release         Release     @relation(fields: [releaseId], references: [id], onDelete: Cascade)

  @@index([releaseId])
}

model PlatformProfile {
  id              String      @id @default(uuid())
  artistId        String?
  dataOrigin      DataOrigin  @default(demo)
  platform        String      // "bandcamp", "soundcloud", "spotify", "discogs", "musicbrainz"
  platformId      String
  profileUrl      String
  ownershipConfidence Int     @default(100) // 0-100
  isAmbiguous     Boolean     @default(false)
  metadataJson    Json?
  createdAt       DateTime    @default(now())
  updatedAt       DateTime    @updatedAt

  artist          Artist?     @relation(fields: [artistId], references: [id], onDelete: SetNull)

  @@unique([platform, platformId])
  @@index([artistId])
  @@index([platform])
}

model Source {
  id              String      @id @default(uuid())
  dataOrigin      DataOrigin  @default(demo)
  name            String      // e.g. "Mock MusicBrainz Adapter", "Internet Archive CDX"
  sourceUri       String
  reliabilityScore Int        @default(100) // 0-100
  lastCheckedAt   DateTime    @default(now())
  createdAt       DateTime    @default(now())

  evidenceRecords Evidence[]

  @@index([dataOrigin])
}

model Evidence {
  id              String                 @id @default(uuid())
  sourceId        String
  dataOrigin      DataOrigin             @default(demo)
  evidenceType    EvidenceType
  sourceUri       String
  rawSnippet      String?
  confidence      Int                    // 0-100
  observedAt      DateTime               @default(now())
  retrievedAt     DateTime               @default(now())

  source          Source                 @relation(fields: [sourceId], references: [id], onDelete: Cascade)
  relationshipEvidence RelationshipEvidence[]

  @@index([sourceId])
  @@index([evidenceType])
}

model Relationship {
  id              String                 @id @default(uuid())
  dataOrigin      DataOrigin             @default(demo)
  fromEntityType  String                 // "Artist", "Release", "Label"
  fromEntityId    String
  toEntityType    String                 // "Artist", "Release", "Label"
  toEntityId      String
  relationshipType String                // "ALIAS_OF", "RELEASED_ON", "COLLABORATED_WITH", "MEMBER_OF"
  assertionStatus AssertionStatus
  confidence      Int                    // 0-100
  reviewer        ReviewerType           @default(system)
  isReversible    Boolean                @default(true)
  isRevoked       Boolean                @default(false)
  createdAt       DateTime               @default(now())
  updatedAt       DateTime               @updatedAt

  relationshipEvidence RelationshipEvidence[]
  findings        Finding[]

  @@index([fromEntityType, fromEntityId])
  @@index([toEntityType, toEntityId])
  @@index([relationshipType])
  @@index([assertionStatus])
}

model RelationshipEvidence {
  relationshipId  String
  evidenceId      String
  dataOrigin      DataOrigin             @default(demo)
  attachedAt      DateTime               @default(now())

  relationship    Relationship           @relation(fields: [relationshipId], references: [id], onDelete: Cascade)
  evidence        Evidence               @relation(fields: [evidenceId], references: [id], onDelete: Cascade)

  @@id([relationshipId, evidenceId])
  @@index([relationshipId])
  @@index([evidenceId])
}

model Investigation {
  id              String                 @id @default(uuid())
  dataOrigin      DataOrigin             @default(demo)
  title           String
  state           InvestigationState     @default(queued)
  autonomyMode    AutonomyMode           @default(fully_autonomous)
  targetEntityType String
  targetEntityId  String
  maxDepth        Int                    @default(2)
  maxTasks        Int                    @default(50)
  timeoutSeconds  Int                    @default(60)
  maxRequests     Int                    @default(100)
  completedTasks  Int                    @default(0)
  failedTasks     Int                    @default(0)
  startedAt       DateTime?
  finishedAt      DateTime?
  createdAt       DateTime               @default(now())
  updatedAt       DateTime               @updatedAt

  tasks           InvestigationTask[]
  findings        Finding[]

  @@index([state])
  @@index([dataOrigin])
}

model InvestigationTask {
  id              String                 @id @default(uuid())
  investigationId String
  dataOrigin      DataOrigin             @default(demo)
  dedupKey        String                 // SHA256(engineName:entityType:entityId:depth)
  engineName      String
  targetEntityType String
  targetEntityId  String
  depth           Int
  state           TaskState              @default(pending)
  outcome         String?                // AdapterOutcome enum string
  errorMessage    String?
  executionTimeMs Int?
  createdAt       DateTime               @default(now())
  updatedAt       DateTime               @updatedAt

  investigation   Investigation          @relation(fields: [investigationId], references: [id], onDelete: Cascade)

  @@unique([investigationId, dedupKey])
  @@index([investigationId, state])
}

model Finding {
  id              String                 @id @default(uuid())
  investigationId String
  relationshipId  String?
  discoveredArtistId String?
  discoveredReleaseId String?
  dataOrigin      DataOrigin             @default(demo)
  engineName      String
  discoveryScore  Float                  // Normalized composite S (0-100)
  soundSimilarity Float                  // Ss (0-100)
  identityUniqueness Float               // Si (0-100)
  obscurity       Float                  // So (0-100)
  archiveSignificance Float              // Sa (0-100)
  connectionRelevance Float              // Sc (0-100)
  gatingConfidence Int                   // Ce (0-100)
  summaryText     String
  createdAt       DateTime               @default(now())

  investigation   Investigation          @relation(fields: [investigationId], references: [id], onDelete: Cascade)
  relationship    Relationship?          @relation(fields: [relationshipId], references: [id], onDelete: SetNull)
  discoveredArtist Artist?               @relation(fields: [discoveredArtistId], references: [id], onDelete: SetNull)
  discoveredRelease Release?             @relation(fields: [discoveredReleaseId], references: [id], onDelete: SetNull)
  vaultItems      VaultItem[]

  @@index([investigationId])
  @@index([discoveryScore])
}

model AvailabilitySnapshot {
  id              String                 @id @default(uuid())
  releaseId       String
  dataOrigin      DataOrigin             @default(demo)
  state           AvailabilityState
  platformUri     String
  snapshotDate    DateTime               @default(now())
  details         String?

  release         Release                @relation(fields: [releaseId], references: [id], onDelete: Cascade)

  @@index([releaseId])
  @@index([state])
}

model VaultCollection {
  id              String                 @id @default(uuid())
  dataOrigin      DataOrigin             @default(demo)
  title           String
  description     String?
  createdAt       DateTime               @default(now())
  updatedAt       DateTime               @updatedAt

  items           VaultItem[]

  @@index([dataOrigin])
}

model VaultItem {
  id              String                 @id @default(uuid())
  collectionId    String
  findingId       String?
  artistId        String?
  releaseId       String?
  dataOrigin      DataOrigin             @default(demo)
  notes           String?
  addedAt         DateTime               @default(now())

  collection      VaultCollection        @relation(fields: [collectionId], references: [id], onDelete: Cascade)
  finding         Finding?               @relation(fields: [findingId], references: [id], onDelete: SetNull)
  artist          Artist?                @relation(fields: [artistId], references: [id], onDelete: SetNull)
  release         Release?               @relation(fields: [releaseId], references: [id], onDelete: SetNull)

  @@index([collectionId])
}
```
