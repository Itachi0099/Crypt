ALTER TABLE "VaultCollection" ADD COLUMN "shareToken" TEXT;

CREATE UNIQUE INDEX "VaultCollection_shareToken_key" ON "VaultCollection"("shareToken");
