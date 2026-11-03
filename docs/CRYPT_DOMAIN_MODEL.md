# CRYPT Domain Model & Persistence Specification — Release R0

**Version:** 1.0.1  
**Status:** Approved with Amendments (Phase 0)  
**ORM Target:** Prisma 5+ with PostgreSQL 16

---

## 1. Domain Entities & Core Responsibilities

| Entity                   | Primary Responsibility                                                                                                                                                                                                            | Data Origin Enforced   |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| **Artist**               | Canonical artist identity record; preserves `rawName`, `nfcName` (display), `caseFoldedKey` (NFKC + case folding, non-unique), and `skeletonKey` (UTR #39 + symbol fallback, non-unique).                                         | Yes (`demo` \| `real`) |
| **Alias**                | Secondary or historical performance identity associated with an artist. Linked reversibly.                                                                                                                                        | Yes (`demo` \| `real`) |
| **Release**              | Audio release entity (album, EP, single, compilation, white label).                                                                                                                                                               | Yes (`demo` \| `real`) |
| **Track**                | Individual track metadata linked to a Release.                                                                                                                                                                                    | Yes (`demo` \| `real`) |
| **Label**                | Record label, micro-imprint, collective, or netlabel.                                                                                                                                                                             | Yes (`demo` \| `real`) |
| **PlatformProfile**      | Platform-specific account (e.g. Bandcamp, SoundCloud, Spotify, Discogs). May have ambiguous ownership or link to multiple entities.                                                                                               | Yes (`demo` \| `real`) |
| **Source**               | Origin entity or archive repository from which facts were gathered (e.g., Discogs dump, Wayback snapshot).                                                                                                                        | Yes (`demo` \| `real`) |
| **Evidence**             | Discrete atomic proof item extracted from a Source. Records `evidenceType`, snippet, and timestamps.                                                                                                                              | Yes (`demo` \| `real`) |
| **Relationship**         | Typed, directed edge between entities using strongly typed FKs (`fromArtistId`, `fromReleaseId`, `fromLabelId`, `toArtistId`, `toReleaseId`, `toLabelId`). Stores `assertionStatus`, confidence (0-100), and reversibility flags. | Yes (`demo` \| `real`) |
| **RelationshipReview**   | Append-only audit history table recording reviews and confidence changes by system or user.                                                                                                                                       | Yes (`demo` \| `real`) |
| **RelationshipEvidence** | Many-to-many junction table connecting a `Relationship` to supporting `Evidence` records.                                                                                                                                         | Yes (`demo` \| `real`) |
| **Investigation**        | Excavation session tracking state machine status, autonomy mode, depth budget, and metrics. State persisted on every transition.                                                                                                  | Yes (`demo` \| `real`) |
| **InvestigationTask**    | Idempotent sub-task within an investigation, uniquely identified by a canonical JSON SHA-256 deduplication key.                                                                                                                   | Yes (`demo` \| `real`) |
| **Finding**              | Standardized research discovery generated during an investigation, with normalized ranking scores.                                                                                                                                | Yes (`demo` \| `real`) |
| **AvailabilitySnapshot** | Observation of current/historical web accessibility and preservation state (`not_found`, `not_indexed`, `unavailable`, `deleted`, `historically_archived`).                                                                       | Yes (`demo` \| `real`) |
| **VaultCollection**      | User-curated preservation set containing bookmarked artists, releases, and network subgraphs.                                                                                                                                     | Yes (`demo` \| `real`) |
| **VaultItem**            | Junction record binding an entity or discovery finding into a VaultCollection.                                                                                                                                                    | Yes (`demo` \| `real`) |

---

## 2. Key Refinements & Structural Axioms

### 2.1 The Two Separate Axes: Evidence Type vs Assertion Status

To prevent conflating _how information was obtained_ with _how much we trust it_, the domain model decouples these into two orthogonal dimensions:

1. **`EvidenceType` (Provenance - How it was obtained):**
   - `direct`: Explicit primary documentation (e.g., liner notes, official artist website, direct bandcamp bio).
   - `indexed`: Secondary catalog or platform database entry (e.g., MusicBrainz relationship, Discogs credit).
   - `archived`: Historical snapshot (e.g., Wayback Machine snapshot of defunct netlabel page, Usenet post).
   - `inferred`: Algorithmic, graph-traversal, or heuristic deduction (e.g., shared rare email address in whois, high audio feature correlation).

2. **`AssertionStatus` (Epistemology - How much it is trusted):**
   - `verified`: Ground truth confirmed by multi-source evidence or manual review.
   - `probable`: High statistical or corroborated likelihood, pending formal proof.
   - `similarity`: Sonic, stylistic, or thematic connection without claiming identity identity.
   - `hypothesis`: Speculative candidate generated by autonomous engine.

### 2.2 Reversible Identity Links & Append-Only Review Log

Artists are **never** destructively merged or deleted when an alias or shared identity is confirmed.

- `Artist` records retain their unique canonical IDs.
- Identity connections are stored in `Relationship` with `relationshipType = "ALIAS_OF"` or `"SAME_PERSON_AS"`.
- Relationships track `confidence` ($0 \dots 100$ enforced via SQL `CHECK (confidence >= 0 AND confidence <= 100)`).
- Every revision or status change creates an immutable record in `RelationshipReview`:
  - `reviewerType`: `system` | `user`
  - `userId`: nullable string
  - `action`: `created` | `confirmed` | `rejected` | `confidence_updated` | `revoked`
  - `confidence`: $0 \dots 100$
  - `note`: optional comment / justification
- If a link is disputed or overturned, the relationship is marked `isRevoked = true`, preserving complete audit history.

### 2.3 Strongly Typed Relationship Endpoints (No Loose Polymorphic Columns)

To guarantee strict database referential integrity, eliminate dangling keys, and support standard foreign key indexing, `Relationship` implements explicit foreign keys rather than polymorphic strings:

- From endpoints: `fromArtistId`, `fromReleaseId`, `fromLabelId`
- To endpoints: `toArtistId`, `toReleaseId`, `toLabelId`

Enforced in PostgreSQL via migration CHECK constraints:

```sql
ALTER TABLE "Relationship" ADD CONSTRAINT check_relationship_from_endpoint
  CHECK ((("fromArtistId" IS NOT NULL)::int + ("fromReleaseId" IS NOT NULL)::int + ("fromLabelId" IS NOT NULL)::int) = 1);

ALTER TABLE "Relationship" ADD CONSTRAINT check_relationship_to_endpoint
  CHECK ((("toArtistId" IS NOT NULL)::int + ("toReleaseId" IS NOT NULL)::int + ("toLabelId" IS NOT NULL)::int) = 1);
```

### 2.4 Unicode Representation & Homoglyph Collision Detection

Every textual entity (Artist, Alias, Label) stores four distinct representations:

1. `rawName`: The exact byte sequence provided by user or upstream source (preserves RTL, combining characters, zero-width characters, emojis).
2. `nfcName`: Unicode Standard Annex #15 Normalization Form C (canonical composition). Primary display form.
3. `caseFoldedKey`: Generated via NFKC followed by Unicode full case-folding (`raw.normalize('NFKC').toLowerCase()`). Collapses fullwidth typography (`ＮＥＯ` $\rightarrow$ `neo`) and stylistic character variations. **Indexed, but strictly NOT unique.**
4. `skeletonKey`: Unicode Technical Report #39 Confusables Skeleton. If input is symbol-only (e.g. `⣾⣽⣻⢿`, `†‡†`), applies fallback:
   $$\text{skeletonKey} = \text{"sym:"} + \text{NFC}(\text{stripIgnorable}(\text{rawName}))$$
   **Indexed, but strictly NOT unique.** Allows detecting collisions between distinct artists claiming identical or homoglyphic names.

### 2.5 Data Origin Isolation: Real Cannot Reference Demo

To ensure mathematical separation between demo test fixtures and verified real discoveries:

- `dataOrigin: demo | real` is required on all models.
- Enforced via PostgreSQL trigger / rule:
  ```sql
  CREATE OR REPLACE FUNCTION check_data_origin_integrity()
  RETURNS TRIGGER AS $$
  BEGIN
    IF NEW."dataOrigin" = 'real' THEN
      IF TG_TABLE_NAME = 'Relationship' THEN
        IF EXISTS (SELECT 1 FROM "Artist" WHERE id = NEW."fromArtistId" AND "dataOrigin" = 'demo') OR
           EXISTS (SELECT 1 FROM "Artist" WHERE id = NEW."toArtistId" AND "dataOrigin" = 'demo') OR
           EXISTS (SELECT 1 FROM "Release" WHERE id = NEW."fromReleaseId" AND "dataOrigin" = 'demo') OR
           EXISTS (SELECT 1 FROM "Release" WHERE id = NEW."toReleaseId" AND "dataOrigin" = 'demo') OR
           EXISTS (SELECT 1 FROM "Label" WHERE id = NEW."fromLabelId" AND "dataOrigin" = 'demo') OR
           EXISTS (SELECT 1 FROM "Label" WHERE id = NEW."toLabelId" AND "dataOrigin" = 'demo') THEN
          RAISE EXCEPTION 'DataOriginViolation: A real Relationship cannot reference demo entities.';
        END IF;
      END IF;
      IF TG_TABLE_NAME = 'Release' THEN
        IF EXISTS (SELECT 1 FROM "Artist" WHERE id = NEW."artistId" AND "dataOrigin" = 'demo') OR
           (NEW."labelId" IS NOT NULL AND EXISTS (SELECT 1 FROM "Label" WHERE id = NEW."labelId" AND "dataOrigin" = 'demo')) THEN
          RAISE EXCEPTION 'DataOriginViolation: A real Release cannot reference demo entities.';
        END IF;
      END IF;
    END IF;
    RETURN NEW;
  END;
  $$ LANGUAGE plpgsql;
  ```
- Tested via an automated integration test verifying that inserting a `real` record pointing to a `demo` entity throws `DataOriginViolation`.

---

## 3. Entity-Relationship Diagram (Mermaid)

```mermaid
erDiagram
    Artist ||--o{ Alias : "has aliases"
    Artist ||--o{ PlatformProfile : "linked profiles"
    Artist ||--o{ Release : "primary artist"
    Artist ||--o{ Relationship : "fromArtist / toArtist"

    Release ||--o{ Track : "contains"
    Release }o--o| Label : "released by"
    Release ||--o{ AvailabilitySnapshot : "has availability records"
    Release ||--o{ Relationship : "fromRelease / toRelease"

    Label ||--o{ Relationship : "fromLabel / toLabel"

    Relationship ||--o{ RelationshipReview : "review history"
    Relationship ||--o{ RelationshipEvidence : "substantiated by"
    Evidence ||--o{ RelationshipEvidence : "supports"
    Source ||--o{ Evidence : "yields"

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

## 4. Prisma Schema Specification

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

enum ReviewAction {
  created
  confirmed
  rejected
  confidence_updated
  revoked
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
  caseFoldedKey   String             // NFKC + case-folded (indexed, NOT unique)
  skeletonKey     String             // UTR #39 + symbol fallback (indexed, NOT unique)
  bio             String?
  country         String?
  foundedYear     Int?
  createdAt       DateTime           @default(now())
  updatedAt       DateTime           @updatedAt

  aliases          Alias[]
  platformProfiles PlatformProfile[]
  releases         Release[]
  findings         Finding[]
  vaultItems       VaultItem[]
  fromRelationships Relationship[]   @relation("FromArtist")
  toRelationships   Relationship[]   @relation("ToArtist")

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
  caseFoldedKey   String      // NFKC + case-folded (indexed, NOT unique)
  skeletonKey     String      // UTR #39 + symbol fallback (indexed, NOT unique)
  contextNote     String?
  createdAt       DateTime    @default(now())
  updatedAt       DateTime    @updatedAt

  artist          Artist      @relation(fields: [artistId], references: [id], onDelete: Cascade)

  @@index([artistId])
  @@index([caseFoldedKey])
  @@index([skeletonKey])
  @@index([dataOrigin])
}

model Label {
  id              String      @id @default(uuid())
  dataOrigin      DataOrigin  @default(demo)
  rawName         String
  nfcName         String
  caseFoldedKey   String      // NFKC + case-folded (indexed, NOT unique)
  country         String?
  websiteUrl      String?
  status          String?     // "active", "defunct", "dormant"
  createdAt       DateTime    @default(now())
  updatedAt       DateTime    @updatedAt

  releases        Release[]
  fromRelationships Relationship[] @relation("FromLabel")
  toRelationships   Relationship[] @relation("ToLabel")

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
  fromRelationships Relationship[]       @relation("FromRelease")
  toRelationships   Relationship[]       @relation("ToRelease")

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
  @@index([dataOrigin])
}

model PlatformProfile {
  id                  String      @id @default(uuid())
  artistId            String?
  dataOrigin          DataOrigin  @default(demo)
  platform            String      // "bandcamp", "soundcloud", "spotify", "discogs", "musicbrainz"
  platformId          String
  profileUrl          String
  ownershipConfidence Int         @default(100) // 0-100
  isAmbiguous         Boolean     @default(false)
  metadataJson        Json?
  createdAt           DateTime    @default(now())
  updatedAt           DateTime    @updatedAt

  artist              Artist?     @relation(fields: [artistId], references: [id], onDelete: SetNull)

  @@unique([platform, platformId])
  @@index([artistId])
  @@index([platform])
  @@index([dataOrigin])
}

model Source {
  id               String      @id @default(uuid())
  dataOrigin       DataOrigin  @default(demo)
  name             String      // e.g. "Mock MusicBrainz Adapter", "Internet Archive CDX"
  sourceUri        String
  reliabilityScore Int         @default(100) // 0-100
  lastCheckedAt    DateTime    @default(now())
  createdAt        DateTime    @default(now())

  evidenceRecords  Evidence[]

  @@index([dataOrigin])
}

model Evidence {
  id                   String                 @id @default(uuid())
  sourceId             String
  dataOrigin           DataOrigin             @default(demo)
  evidenceType         EvidenceType
  sourceUri            String
  rawSnippet           String?
  confidence           Int                    // 0-100 (CHECK constraint)
  observedAt           DateTime               @default(now())
  retrievedAt          DateTime               @default(now())

  source               Source                 @relation(fields: [sourceId], references: [id], onDelete: Cascade)
  relationshipEvidence RelationshipEvidence[]

  @@index([sourceId])
  @@index([evidenceType])
  @@index([dataOrigin])
}

model Relationship {
  id               String                 @id @default(uuid())
  dataOrigin       DataOrigin             @default(demo)

  // Typed FK endpoints (mutually exclusive via CHECK constraint)
  fromArtistId     String?
  fromReleaseId    String?
  fromLabelId      String?
  toArtistId       String?
  toReleaseId      String?
  toLabelId        String?

  relationshipType String                 // "ALIAS_OF", "RELEASED_ON", "COLLABORATED_WITH", "MEMBER_OF"
  assertionStatus  AssertionStatus
  confidence       Int                    // 0-100 (CHECK constraint)
  isReversible     Boolean                @default(true)
  isRevoked        Boolean                @default(false)
  createdAt        DateTime               @default(now())
  updatedAt        DateTime               @updatedAt

  fromArtist       Artist?                @relation("FromArtist", fields: [fromArtistId], references: [id], onDelete: Cascade)
  fromRelease      Release?               @relation("FromRelease", fields: [fromReleaseId], references: [id], onDelete: Cascade)
  fromLabel        Label?                 @relation("FromLabel", fields: [fromLabelId], references: [id], onDelete: Cascade)
  toArtist         Artist?                @relation("ToArtist", fields: [toArtistId], references: [id], onDelete: Cascade)
  toRelease        Release?               @relation("ToRelease", fields: [toReleaseId], references: [id], onDelete: Cascade)
  toLabel          Label?                 @relation("ToLabel", fields: [toLabelId], references: [id], onDelete: Cascade)

  relationshipEvidence RelationshipEvidence[]
  reviews              RelationshipReview[]
  findings             Finding[]

  @@index([fromArtistId])
  @@index([toArtistId])
  @@index([fromReleaseId])
  @@index([toReleaseId])
  @@index([fromLabelId])
  @@index([toLabelId])
  @@index([relationshipType])
  @@index([assertionStatus])
  @@index([dataOrigin])
}

model RelationshipReview {
  id             String       @id @default(uuid())
  relationshipId String
  dataOrigin     DataOrigin   @default(demo)
  reviewerType   ReviewerType // system | user
  userId         String?
  action         ReviewAction // created | confirmed | rejected | confidence_updated | revoked
  confidence     Int          // 0-100 (CHECK constraint)
  note           String?
  createdAt      DateTime     @default(now())

  relationship   Relationship @relation(fields: [relationshipId], references: [id], onDelete: Cascade)

  @@index([relationshipId])
  @@index([dataOrigin])
}

model RelationshipEvidence {
  relationshipId String
  evidenceId     String
  dataOrigin     DataOrigin             @default(demo)
  attachedAt     DateTime               @default(now())

  relationship   Relationship           @relation(fields: [relationshipId], references: [id], onDelete: Cascade)
  evidence       Evidence               @relation(fields: [evidenceId], references: [id], onDelete: Cascade)

  @@id([relationshipId, evidenceId])
  @@index([relationshipId])
  @@index([evidenceId])
  @@index([dataOrigin])
}

model Investigation {
  id               String                 @id @default(uuid())
  dataOrigin       DataOrigin             @default(demo)
  title            String
  state            InvestigationState     @default(queued)
  autonomyMode     AutonomyMode           @default(fully_autonomous)
  targetEntityType String
  targetEntityId   String
  maxDepth         Int                    @default(2)
  maxTasks         Int                    @default(50)
  timeoutSeconds   Int                    @default(60)
  maxRequests      Int                    @default(100)
  completedTasks   Int                    @default(0)
  failedTasks      Int                    @default(0)
  startedAt        DateTime?
  finishedAt       DateTime?
  createdAt        DateTime               @default(now())
  updatedAt        DateTime               @updatedAt

  tasks            InvestigationTask[]
  findings         Finding[]

  @@index([state])
  @@index([dataOrigin])
}

model InvestigationTask {
  id               String                 @id @default(uuid())
  investigationId  String
  dataOrigin       DataOrigin             @default(demo)
  dedupKey         String                 // SHA256(canonicalJSON(task))
  engineName       String
  targetEntityType String
  targetEntityId   String
  depth            Int
  state            TaskState              @default(pending)
  outcome          String?                // AdapterOutcome enum string
  errorMessage     String?
  executionTimeMs  Int?
  createdAt        DateTime               @default(now())
  updatedAt        DateTime               @updatedAt

  investigation    Investigation          @relation(fields: [investigationId], references: [id], onDelete: Cascade)

  @@unique([investigationId, dedupKey])
  @@index([investigationId, state])
  @@index([dataOrigin])
}

model Finding {
  id                  String                 @id @default(uuid())
  investigationId     String
  relationshipId      String?
  discoveredArtistId  String?
  discoveredReleaseId String?
  dataOrigin          DataOrigin             @default(demo)
  engineName          String
  discoveryScore      Float                  // Normalized composite S (0-100)
  soundSimilarity     Float                  // Ss (0-100)
  identityUniqueness  Float                  // Si (0-100)
  obscurity           Float                  // So (0-100)
  archiveSignificance Float                  // Sa (0-100)
  connectionRelevance Float                  // Sc (0-100)
  gatingConfidence    Int                    // Ce (0-100)
  summaryText         String
  createdAt           DateTime               @default(now())

  investigation       Investigation          @relation(fields: [investigationId], references: [id], onDelete: Cascade)
  relationship        Relationship?          @relation(fields: [relationshipId], references: [id], onDelete: SetNull)
  discoveredArtist    Artist?                @relation(fields: [discoveredArtistId], references: [id], onDelete: SetNull)
  discoveredRelease   Release?               @relation(fields: [discoveredReleaseId], references: [id], onDelete: SetNull)
  vaultItems          VaultItem[]

  @@index([investigationId])
  @@index([discoveryScore])
  @@index([dataOrigin])
}

model AvailabilitySnapshot {
  id           String                 @id @default(uuid())
  releaseId    String
  dataOrigin   DataOrigin             @default(demo)
  state        AvailabilityState
  platformUri  String
  snapshotDate DateTime               @default(now())
  details      String?

  release      Release                @relation(fields: [releaseId], references: [id], onDelete: Cascade)

  @@index([releaseId])
  @@index([state])
  @@index([dataOrigin])
}

model VaultCollection {
  id          String                 @id @default(uuid())
  dataOrigin  DataOrigin             @default(demo)
  title       String
  description String?
  createdAt   DateTime               @default(now())
  updatedAt   DateTime               @updatedAt

  items       VaultItem[]

  @@index([dataOrigin])
}

model VaultItem {
  id           String                 @id @default(uuid())
  collectionId String
  findingId    String?
  artistId     String?
  releaseId    String?
  dataOrigin   DataOrigin             @default(demo)
  notes        String?
  addedAt      DateTime               @default(now())

  collection   VaultCollection        @relation(fields: [collectionId], references: [id], onDelete: Cascade)
  finding      Finding?               @relation(fields: [findingId], references: [id], onDelete: SetNull)
  artist       Artist?                @relation(fields: [artistId], references: [id], onDelete: SetNull)
  release      Release?               @relation(fields: [releaseId], references: [id], onDelete: SetNull)

  @@index([collectionId])
  @@index([dataOrigin])
}
```
