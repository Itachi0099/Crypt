-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "DataOrigin" AS ENUM ('demo', 'real');

-- CreateEnum
CREATE TYPE "EvidenceType" AS ENUM ('direct', 'indexed', 'archived', 'inferred');

-- CreateEnum
CREATE TYPE "AssertionStatus" AS ENUM ('verified', 'probable', 'similarity', 'hypothesis');

-- CreateEnum
CREATE TYPE "ReviewerType" AS ENUM ('system', 'user');

-- CreateEnum
CREATE TYPE "ReviewAction" AS ENUM ('created', 'confirmed', 'rejected', 'confidence_updated', 'revoked');

-- CreateEnum
CREATE TYPE "AvailabilityState" AS ENUM ('not_found', 'not_indexed', 'unavailable', 'deleted', 'historically_archived');

-- CreateEnum
CREATE TYPE "InvestigationState" AS ENUM ('queued', 'running', 'paused', 'awaiting_approval', 'completed', 'failed', 'cancelled');

-- CreateEnum
CREATE TYPE "AutonomyMode" AS ENUM ('fully_autonomous', 'semi_autonomous');

-- CreateEnum
CREATE TYPE "TaskState" AS ENUM ('pending', 'running', 'completed', 'failed', 'skipped');

-- CreateTable
CREATE TABLE "Artist" (
    "id" TEXT NOT NULL,
    "dataOrigin" "DataOrigin" NOT NULL DEFAULT 'demo',
    "rawName" TEXT NOT NULL,
    "nfcName" TEXT NOT NULL,
    "caseFoldedKey" TEXT NOT NULL,
    "skeletonKey" TEXT NOT NULL,
    "bio" TEXT,
    "country" TEXT,
    "foundedYear" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Artist_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Alias" (
    "id" TEXT NOT NULL,
    "artistId" TEXT NOT NULL,
    "dataOrigin" "DataOrigin" NOT NULL DEFAULT 'demo',
    "rawName" TEXT NOT NULL,
    "nfcName" TEXT NOT NULL,
    "caseFoldedKey" TEXT NOT NULL,
    "skeletonKey" TEXT NOT NULL,
    "contextNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Alias_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Label" (
    "id" TEXT NOT NULL,
    "dataOrigin" "DataOrigin" NOT NULL DEFAULT 'demo',
    "rawName" TEXT NOT NULL,
    "nfcName" TEXT NOT NULL,
    "caseFoldedKey" TEXT NOT NULL,
    "country" TEXT,
    "websiteUrl" TEXT,
    "status" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Label_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Release" (
    "id" TEXT NOT NULL,
    "artistId" TEXT NOT NULL,
    "labelId" TEXT,
    "dataOrigin" "DataOrigin" NOT NULL DEFAULT 'demo',
    "rawTitle" TEXT NOT NULL,
    "nfcTitle" TEXT NOT NULL,
    "releaseType" TEXT NOT NULL,
    "catalogNumber" TEXT,
    "releaseYear" INTEGER,
    "releaseDate" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Release_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Track" (
    "id" TEXT NOT NULL,
    "releaseId" TEXT NOT NULL,
    "dataOrigin" "DataOrigin" NOT NULL DEFAULT 'demo',
    "rawTitle" TEXT NOT NULL,
    "nfcTitle" TEXT NOT NULL,
    "trackNumber" INTEGER,
    "durationSeconds" INTEGER,
    "isrc" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Track_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlatformProfile" (
    "id" TEXT NOT NULL,
    "artistId" TEXT,
    "dataOrigin" "DataOrigin" NOT NULL DEFAULT 'demo',
    "platform" TEXT NOT NULL,
    "platformId" TEXT NOT NULL,
    "profileUrl" TEXT NOT NULL,
    "ownershipConfidence" INTEGER NOT NULL DEFAULT 100,
    "isAmbiguous" BOOLEAN NOT NULL DEFAULT false,
    "metadataJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlatformProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Source" (
    "id" TEXT NOT NULL,
    "dataOrigin" "DataOrigin" NOT NULL DEFAULT 'demo',
    "name" TEXT NOT NULL,
    "sourceUri" TEXT NOT NULL,
    "reliabilityScore" INTEGER NOT NULL DEFAULT 100,
    "lastCheckedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Source_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Evidence" (
    "id" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "dataOrigin" "DataOrigin" NOT NULL DEFAULT 'demo',
    "evidenceType" "EvidenceType" NOT NULL,
    "sourceUri" TEXT NOT NULL,
    "rawSnippet" TEXT,
    "confidence" INTEGER NOT NULL,
    "observedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "retrievedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Evidence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Relationship" (
    "id" TEXT NOT NULL,
    "dataOrigin" "DataOrigin" NOT NULL DEFAULT 'demo',
    "fromAliasId" TEXT,
    "fromArtistId" TEXT,
    "fromReleaseId" TEXT,
    "fromLabelId" TEXT,
    "toAliasId" TEXT,
    "toArtistId" TEXT,
    "toReleaseId" TEXT,
    "toLabelId" TEXT,
    "relationshipType" TEXT NOT NULL,
    "assertionStatus" "AssertionStatus" NOT NULL,
    "confidence" INTEGER NOT NULL,
    "isReversible" BOOLEAN NOT NULL DEFAULT true,
    "isRevoked" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Relationship_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RelationshipReview" (
    "id" TEXT NOT NULL,
    "relationshipId" TEXT NOT NULL,
    "dataOrigin" "DataOrigin" NOT NULL DEFAULT 'demo',
    "reviewerType" "ReviewerType" NOT NULL,
    "userId" TEXT,
    "action" "ReviewAction" NOT NULL,
    "confidence" INTEGER NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RelationshipReview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RelationshipEvidence" (
    "relationshipId" TEXT NOT NULL,
    "evidenceId" TEXT NOT NULL,
    "dataOrigin" "DataOrigin" NOT NULL DEFAULT 'demo',
    "attachedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RelationshipEvidence_pkey" PRIMARY KEY ("relationshipId","evidenceId")
);

-- CreateTable
CREATE TABLE "Investigation" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "dataOrigin" "DataOrigin" NOT NULL DEFAULT 'demo',
    "title" TEXT NOT NULL,
    "state" "InvestigationState" NOT NULL DEFAULT 'queued',
    "autonomyMode" "AutonomyMode" NOT NULL DEFAULT 'fully_autonomous',
    "targetEntityType" TEXT NOT NULL,
    "targetEntityId" TEXT NOT NULL,
    "engines" TEXT[],
    "maxDepth" INTEGER NOT NULL DEFAULT 2,
    "maxTasks" INTEGER NOT NULL DEFAULT 50,
    "timeoutSeconds" INTEGER NOT NULL DEFAULT 60,
    "maxRequests" INTEGER NOT NULL DEFAULT 100,
    "completedTasks" INTEGER NOT NULL DEFAULT 0,
    "failedTasks" INTEGER NOT NULL DEFAULT 0,
    "startedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Investigation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvestigationTask" (
    "id" TEXT NOT NULL,
    "investigationId" TEXT NOT NULL,
    "dataOrigin" "DataOrigin" NOT NULL DEFAULT 'demo',
    "dedupKey" TEXT NOT NULL,
    "engineName" TEXT NOT NULL,
    "targetEntityType" TEXT NOT NULL,
    "targetEntityId" TEXT NOT NULL,
    "depth" INTEGER NOT NULL,
    "state" "TaskState" NOT NULL DEFAULT 'pending',
    "outcome" TEXT,
    "errorMessage" TEXT,
    "executionTimeMs" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InvestigationTask_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Finding" (
    "id" TEXT NOT NULL,
    "investigationId" TEXT NOT NULL,
    "relationshipId" TEXT,
    "discoveredArtistId" TEXT,
    "discoveredReleaseId" TEXT,
    "dataOrigin" "DataOrigin" NOT NULL DEFAULT 'demo',
    "engineName" TEXT NOT NULL,
    "discoveryScore" DOUBLE PRECISION NOT NULL,
    "soundSimilarity" DOUBLE PRECISION NOT NULL,
    "identityUniqueness" DOUBLE PRECISION NOT NULL,
    "obscurity" DOUBLE PRECISION NOT NULL,
    "archiveSignificance" DOUBLE PRECISION NOT NULL,
    "connectionRelevance" DOUBLE PRECISION NOT NULL,
    "gatingConfidence" INTEGER NOT NULL,
    "discoveredEntityId" TEXT NOT NULL,
    "depth" INTEGER NOT NULL,
    "summaryText" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Finding_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AvailabilitySnapshot" (
    "id" TEXT NOT NULL,
    "releaseId" TEXT NOT NULL,
    "dataOrigin" "DataOrigin" NOT NULL DEFAULT 'demo',
    "state" "AvailabilityState" NOT NULL,
    "platformUri" TEXT NOT NULL,
    "snapshotDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "details" TEXT,

    CONSTRAINT "AvailabilitySnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VaultCollection" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "dataOrigin" "DataOrigin" NOT NULL DEFAULT 'demo',
    "title" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VaultCollection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VaultItem" (
    "id" TEXT NOT NULL,
    "collectionId" TEXT NOT NULL,
    "findingId" TEXT,
    "artistId" TEXT,
    "releaseId" TEXT,
    "dataOrigin" "DataOrigin" NOT NULL DEFAULT 'demo',
    "notes" TEXT,
    "addedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VaultItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Artist_nfcName_idx" ON "Artist"("nfcName");

-- CreateIndex
CREATE INDEX "Artist_caseFoldedKey_idx" ON "Artist"("caseFoldedKey");

-- CreateIndex
CREATE INDEX "Artist_skeletonKey_idx" ON "Artist"("skeletonKey");

-- CreateIndex
CREATE INDEX "Artist_dataOrigin_idx" ON "Artist"("dataOrigin");

-- CreateIndex
CREATE INDEX "Alias_artistId_idx" ON "Alias"("artistId");

-- CreateIndex
CREATE INDEX "Alias_caseFoldedKey_idx" ON "Alias"("caseFoldedKey");

-- CreateIndex
CREATE INDEX "Alias_skeletonKey_idx" ON "Alias"("skeletonKey");

-- CreateIndex
CREATE INDEX "Alias_dataOrigin_idx" ON "Alias"("dataOrigin");

-- CreateIndex
CREATE INDEX "Label_caseFoldedKey_idx" ON "Label"("caseFoldedKey");

-- CreateIndex
CREATE INDEX "Label_dataOrigin_idx" ON "Label"("dataOrigin");

-- CreateIndex
CREATE INDEX "Release_artistId_idx" ON "Release"("artistId");

-- CreateIndex
CREATE INDEX "Release_labelId_idx" ON "Release"("labelId");

-- CreateIndex
CREATE INDEX "Release_dataOrigin_idx" ON "Release"("dataOrigin");

-- CreateIndex
CREATE INDEX "Track_releaseId_idx" ON "Track"("releaseId");

-- CreateIndex
CREATE INDEX "Track_dataOrigin_idx" ON "Track"("dataOrigin");

-- CreateIndex
CREATE INDEX "PlatformProfile_artistId_idx" ON "PlatformProfile"("artistId");

-- CreateIndex
CREATE INDEX "PlatformProfile_platform_idx" ON "PlatformProfile"("platform");

-- CreateIndex
CREATE INDEX "PlatformProfile_dataOrigin_idx" ON "PlatformProfile"("dataOrigin");

-- CreateIndex
CREATE UNIQUE INDEX "PlatformProfile_platform_platformId_key" ON "PlatformProfile"("platform", "platformId");

-- CreateIndex
CREATE INDEX "Source_dataOrigin_idx" ON "Source"("dataOrigin");

-- CreateIndex
CREATE INDEX "Evidence_sourceId_idx" ON "Evidence"("sourceId");

-- CreateIndex
CREATE INDEX "Evidence_evidenceType_idx" ON "Evidence"("evidenceType");

-- CreateIndex
CREATE INDEX "Evidence_dataOrigin_idx" ON "Evidence"("dataOrigin");

-- CreateIndex
CREATE INDEX "Relationship_fromAliasId_idx" ON "Relationship"("fromAliasId");

-- CreateIndex
CREATE INDEX "Relationship_fromArtistId_idx" ON "Relationship"("fromArtistId");

-- CreateIndex
CREATE INDEX "Relationship_toAliasId_idx" ON "Relationship"("toAliasId");

-- CreateIndex
CREATE INDEX "Relationship_toArtistId_idx" ON "Relationship"("toArtistId");

-- CreateIndex
CREATE INDEX "Relationship_fromReleaseId_idx" ON "Relationship"("fromReleaseId");

-- CreateIndex
CREATE INDEX "Relationship_toReleaseId_idx" ON "Relationship"("toReleaseId");

-- CreateIndex
CREATE INDEX "Relationship_fromLabelId_idx" ON "Relationship"("fromLabelId");

-- CreateIndex
CREATE INDEX "Relationship_toLabelId_idx" ON "Relationship"("toLabelId");

-- CreateIndex
CREATE INDEX "Relationship_relationshipType_idx" ON "Relationship"("relationshipType");

-- CreateIndex
CREATE INDEX "Relationship_assertionStatus_idx" ON "Relationship"("assertionStatus");

-- CreateIndex
CREATE INDEX "Relationship_dataOrigin_idx" ON "Relationship"("dataOrigin");

-- CreateIndex
CREATE INDEX "RelationshipReview_relationshipId_idx" ON "RelationshipReview"("relationshipId");

-- CreateIndex
CREATE INDEX "RelationshipReview_dataOrigin_idx" ON "RelationshipReview"("dataOrigin");

-- CreateIndex
CREATE INDEX "RelationshipEvidence_relationshipId_idx" ON "RelationshipEvidence"("relationshipId");

-- CreateIndex
CREATE INDEX "RelationshipEvidence_evidenceId_idx" ON "RelationshipEvidence"("evidenceId");

-- CreateIndex
CREATE INDEX "RelationshipEvidence_dataOrigin_idx" ON "RelationshipEvidence"("dataOrigin");

-- CreateIndex
CREATE INDEX "Investigation_state_idx" ON "Investigation"("state");

-- CreateIndex
CREATE INDEX "Investigation_ownerId_idx" ON "Investigation"("ownerId");

-- CreateIndex
CREATE INDEX "Investigation_dataOrigin_idx" ON "Investigation"("dataOrigin");

-- CreateIndex
CREATE INDEX "InvestigationTask_investigationId_state_idx" ON "InvestigationTask"("investigationId", "state");

-- CreateIndex
CREATE INDEX "InvestigationTask_dataOrigin_idx" ON "InvestigationTask"("dataOrigin");

-- CreateIndex
CREATE UNIQUE INDEX "InvestigationTask_investigationId_dedupKey_key" ON "InvestigationTask"("investigationId", "dedupKey");

-- CreateIndex
CREATE INDEX "Finding_investigationId_idx" ON "Finding"("investigationId");

-- CreateIndex
CREATE INDEX "Finding_discoveryScore_idx" ON "Finding"("discoveryScore");

-- CreateIndex
CREATE INDEX "Finding_dataOrigin_idx" ON "Finding"("dataOrigin");

-- CreateIndex
CREATE UNIQUE INDEX "Finding_investigationId_relationshipId_key" ON "Finding"("investigationId", "relationshipId");

-- CreateIndex
CREATE INDEX "AvailabilitySnapshot_releaseId_idx" ON "AvailabilitySnapshot"("releaseId");

-- CreateIndex
CREATE INDEX "AvailabilitySnapshot_state_idx" ON "AvailabilitySnapshot"("state");

-- CreateIndex
CREATE INDEX "AvailabilitySnapshot_dataOrigin_idx" ON "AvailabilitySnapshot"("dataOrigin");

-- CreateIndex
CREATE INDEX "VaultCollection_ownerId_idx" ON "VaultCollection"("ownerId");

-- CreateIndex
CREATE INDEX "VaultCollection_dataOrigin_idx" ON "VaultCollection"("dataOrigin");

-- CreateIndex
CREATE INDEX "VaultItem_collectionId_idx" ON "VaultItem"("collectionId");

-- CreateIndex
CREATE INDEX "VaultItem_dataOrigin_idx" ON "VaultItem"("dataOrigin");

-- CreateIndex
CREATE UNIQUE INDEX "VaultItem_collectionId_findingId_key" ON "VaultItem"("collectionId", "findingId");

-- AddForeignKey
ALTER TABLE "Alias" ADD CONSTRAINT "Alias_artistId_fkey" FOREIGN KEY ("artistId") REFERENCES "Artist"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Release" ADD CONSTRAINT "Release_artistId_fkey" FOREIGN KEY ("artistId") REFERENCES "Artist"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Release" ADD CONSTRAINT "Release_labelId_fkey" FOREIGN KEY ("labelId") REFERENCES "Label"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Track" ADD CONSTRAINT "Track_releaseId_fkey" FOREIGN KEY ("releaseId") REFERENCES "Release"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlatformProfile" ADD CONSTRAINT "PlatformProfile_artistId_fkey" FOREIGN KEY ("artistId") REFERENCES "Artist"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Evidence" ADD CONSTRAINT "Evidence_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "Source"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Relationship" ADD CONSTRAINT "Relationship_fromAliasId_fkey" FOREIGN KEY ("fromAliasId") REFERENCES "Alias"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Relationship" ADD CONSTRAINT "Relationship_fromArtistId_fkey" FOREIGN KEY ("fromArtistId") REFERENCES "Artist"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Relationship" ADD CONSTRAINT "Relationship_fromReleaseId_fkey" FOREIGN KEY ("fromReleaseId") REFERENCES "Release"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Relationship" ADD CONSTRAINT "Relationship_fromLabelId_fkey" FOREIGN KEY ("fromLabelId") REFERENCES "Label"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Relationship" ADD CONSTRAINT "Relationship_toAliasId_fkey" FOREIGN KEY ("toAliasId") REFERENCES "Alias"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Relationship" ADD CONSTRAINT "Relationship_toArtistId_fkey" FOREIGN KEY ("toArtistId") REFERENCES "Artist"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Relationship" ADD CONSTRAINT "Relationship_toReleaseId_fkey" FOREIGN KEY ("toReleaseId") REFERENCES "Release"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Relationship" ADD CONSTRAINT "Relationship_toLabelId_fkey" FOREIGN KEY ("toLabelId") REFERENCES "Label"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RelationshipReview" ADD CONSTRAINT "RelationshipReview_relationshipId_fkey" FOREIGN KEY ("relationshipId") REFERENCES "Relationship"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RelationshipEvidence" ADD CONSTRAINT "RelationshipEvidence_relationshipId_fkey" FOREIGN KEY ("relationshipId") REFERENCES "Relationship"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RelationshipEvidence" ADD CONSTRAINT "RelationshipEvidence_evidenceId_fkey" FOREIGN KEY ("evidenceId") REFERENCES "Evidence"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvestigationTask" ADD CONSTRAINT "InvestigationTask_investigationId_fkey" FOREIGN KEY ("investigationId") REFERENCES "Investigation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Finding" ADD CONSTRAINT "Finding_investigationId_fkey" FOREIGN KEY ("investigationId") REFERENCES "Investigation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Finding" ADD CONSTRAINT "Finding_relationshipId_fkey" FOREIGN KEY ("relationshipId") REFERENCES "Relationship"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Finding" ADD CONSTRAINT "Finding_discoveredArtistId_fkey" FOREIGN KEY ("discoveredArtistId") REFERENCES "Artist"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Finding" ADD CONSTRAINT "Finding_discoveredReleaseId_fkey" FOREIGN KEY ("discoveredReleaseId") REFERENCES "Release"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AvailabilitySnapshot" ADD CONSTRAINT "AvailabilitySnapshot_releaseId_fkey" FOREIGN KEY ("releaseId") REFERENCES "Release"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VaultItem" ADD CONSTRAINT "VaultItem_collectionId_fkey" FOREIGN KEY ("collectionId") REFERENCES "VaultCollection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VaultItem" ADD CONSTRAINT "VaultItem_findingId_fkey" FOREIGN KEY ("findingId") REFERENCES "Finding"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VaultItem" ADD CONSTRAINT "VaultItem_artistId_fkey" FOREIGN KEY ("artistId") REFERENCES "Artist"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VaultItem" ADD CONSTRAINT "VaultItem_releaseId_fkey" FOREIGN KEY ("releaseId") REFERENCES "Release"("id") ON DELETE SET NULL ON UPDATE CASCADE;


ALTER TABLE "Relationship"
  ADD CONSTRAINT "relationship_endpoints" CHECK (
    num_nonnulls("fromArtistId", "fromAliasId", "fromReleaseId", "fromLabelId") = 1
    AND num_nonnulls("toArtistId", "toAliasId", "toReleaseId", "toLabelId") = 1
  ),
  ADD CONSTRAINT "relationship_confidence" CHECK ("confidence" BETWEEN 0 AND 100);

ALTER TABLE "Evidence"
  ADD CONSTRAINT "evidence_confidence" CHECK ("confidence" BETWEEN 0 AND 100);

ALTER TABLE "RelationshipReview"
  ADD CONSTRAINT "review_confidence" CHECK ("confidence" BETWEEN 0 AND 100);

ALTER TABLE "Investigation" ADD CONSTRAINT "investigation_budgets" CHECK (
  "maxDepth" BETWEEN 0 AND 5 AND "maxTasks" > 0 AND "maxRequests" > 0 AND "timeoutSeconds" > 0
);

ALTER TABLE "VaultItem" ADD CONSTRAINT "vault_item_has_target" CHECK (
  num_nonnulls("findingId", "artistId", "releaseId") >= 1
);

CREATE FUNCTION crypt_origin_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."dataOrigin" IS DISTINCT FROM OLD."dataOrigin" THEN
    RAISE EXCEPTION 'dataOrigin is immutable'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE FUNCTION crypt_check_origin() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  reference_id text := to_jsonb(NEW)->>TG_ARGV[0];
  reference_origin text;
BEGIN
  IF reference_id IS NOT NULL THEN
    EXECUTE format('SELECT "dataOrigin"::text FROM %I.%I WHERE id = $1', TG_TABLE_SCHEMA, TG_ARGV[1])
      INTO reference_origin USING reference_id;
    IF reference_origin IS NOT NULL AND reference_origin <> NEW."dataOrigin"::text THEN
      RAISE EXCEPTION 'dataOrigin differs from % reference', TG_ARGV[0]
        USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DO $$
DECLARE
  origin_table record;
  reference record;
BEGIN
  FOR origin_table IN
    SELECT table_name FROM information_schema.columns
    WHERE table_schema = current_schema() AND column_name = 'dataOrigin'
  LOOP
    EXECUTE format(
      'CREATE TRIGGER crypt_origin_immutable BEFORE UPDATE OF "dataOrigin" ON %I FOR EACH ROW EXECUTE FUNCTION crypt_origin_immutable()',
      origin_table.table_name
    );
  END LOOP;

  FOR reference IN
    SELECT links.conname, child.relname AS child_table, parent.relname AS parent_table, key.attname AS child_key
    FROM pg_constraint links
    JOIN pg_class child ON child.oid = links.conrelid
    JOIN pg_class parent ON parent.oid = links.confrelid
    JOIN pg_attribute key ON key.attrelid = child.oid AND key.attnum = links.conkey[1]
    JOIN pg_attribute parent_key ON parent_key.attrelid = parent.oid AND parent_key.attnum = links.confkey[1]
    JOIN pg_namespace ns ON ns.oid = child.relnamespace AND ns.oid = parent.relnamespace
    WHERE links.contype = 'f' AND cardinality(links.conkey) = 1 AND parent_key.attname = 'id'
      AND ns.nspname = current_schema()
      AND EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid = child.oid AND attname = 'dataOrigin' AND NOT attisdropped)
      AND EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid = parent.oid AND attname = 'dataOrigin' AND NOT attisdropped)
  LOOP
    EXECUTE format(
      'CREATE TRIGGER %I BEFORE INSERT OR UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION crypt_check_origin(%L, %L)',
      reference.conname || '_origin', reference.child_table, reference.child_key, reference.parent_table
    );
  END LOOP;
END;
$$;

CREATE FUNCTION crypt_require_relationship_evidence() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  relationship_id text;
BEGIN
  IF TG_TABLE_NAME = 'Relationship' THEN
    relationship_id := NEW.id;
  ELSE
    relationship_id := OLD."relationshipId";
  END IF;
  IF EXISTS (SELECT 1 FROM "Relationship" WHERE id = relationship_id)
    AND NOT EXISTS (SELECT 1 FROM "RelationshipEvidence" WHERE "relationshipId" = relationship_id) THEN
    RAISE EXCEPTION 'Relationship % requires evidence', relationship_id USING ERRCODE = '23514';
  END IF;
  RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER crypt_relationship_requires_evidence
  AFTER INSERT ON "Relationship" DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION crypt_require_relationship_evidence();

CREATE CONSTRAINT TRIGGER crypt_relationship_keeps_evidence
  AFTER DELETE OR UPDATE ON "RelationshipEvidence" DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION crypt_require_relationship_evidence();
