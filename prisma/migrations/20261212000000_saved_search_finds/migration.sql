ALTER TABLE "VaultItem"
  ADD COLUMN "discoveryKey" TEXT,
  ADD COLUMN "discoverySnapshot" JSONB,
  DROP CONSTRAINT "vault_item_has_target",
  ADD CONSTRAINT "vault_item_has_target" CHECK (
    num_nonnulls("findingId", "artistId", "releaseId", "graphSnapshot", "discoverySnapshot") >= 1
    AND ("graphKey" IS NULL) = ("graphSnapshot" IS NULL)
    AND ("discoveryKey" IS NULL) = ("discoverySnapshot" IS NULL)
    AND (
      "discoverySnapshot" IS NULL OR (
        "dataOrigin" = 'real'
        AND num_nonnulls("findingId", "artistId", "releaseId", "graphSnapshot") = 0
        AND jsonb_typeof("discoverySnapshot") = 'object'
      )
    )
  );

CREATE UNIQUE INDEX "VaultItem_collectionId_discoveryKey_key"
  ON "VaultItem"("collectionId", "discoveryKey");
