CREATE TYPE "VaultSuggestionStatus" AS ENUM ('pending', 'approved', 'declined');

CREATE TABLE "VaultSuggestion" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "collectionId" TEXT NOT NULL REFERENCES "VaultCollection"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "url" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "note" TEXT,
  "status" "VaultSuggestionStatus" NOT NULL DEFAULT 'pending',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reviewedAt" TIMESTAMP(3)
);

CREATE UNIQUE INDEX "VaultSuggestion_collectionId_url_key" ON "VaultSuggestion" ("collectionId", "url");
CREATE INDEX "VaultSuggestion_collectionId_status_idx" ON "VaultSuggestion" ("collectionId", "status");

ALTER TABLE "VaultItem"
  ADD COLUMN "suggestionId" TEXT REFERENCES "VaultSuggestion"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  DROP CONSTRAINT "vault_item_has_target",
  ADD CONSTRAINT "vault_item_has_target" CHECK (
    num_nonnulls("findingId", "artistId", "releaseId", "graphSnapshot", "discoverySnapshot", "suggestionId") >= 1
    AND ("graphKey" IS NULL) = ("graphSnapshot" IS NULL)
    AND ("discoveryKey" IS NULL) = ("discoverySnapshot" IS NULL)
    AND ("discoverySnapshot" IS NULL OR (
      "dataOrigin" = 'real'
      AND num_nonnulls("findingId", "artistId", "releaseId", "graphSnapshot", "suggestionId") = 0
      AND jsonb_typeof("discoverySnapshot") = 'object'
    ))
    AND ("suggestionId" IS NULL OR (
      "dataOrigin" = 'real'
      AND num_nonnulls("findingId", "artistId", "releaseId", "graphSnapshot", "discoverySnapshot") = 0
    ))
  );

CREATE UNIQUE INDEX "VaultItem_suggestionId_key" ON "VaultItem" ("suggestionId");
