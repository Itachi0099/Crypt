ALTER TABLE "VaultItem"
  ADD COLUMN "graphKey" TEXT,
  ADD COLUMN "graphSnapshot" JSONB,
  DROP CONSTRAINT "vault_item_has_target",
  ADD CONSTRAINT "vault_item_has_target" CHECK (
    num_nonnulls("findingId", "artistId", "releaseId", "graphSnapshot") >= 1
    AND ("graphKey" IS NULL) = ("graphSnapshot" IS NULL)
  );

CREATE UNIQUE INDEX "VaultItem_collectionId_graphKey_key" ON "VaultItem"("collectionId", "graphKey");
