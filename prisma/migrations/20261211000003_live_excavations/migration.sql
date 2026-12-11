CREATE TABLE "CatalogNode" (
  "id" TEXT PRIMARY KEY,
  "dataOrigin" "DataOrigin" NOT NULL DEFAULT 'real',
  "kind" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "sourceName" TEXT NOT NULL,
  "sourceUrl" TEXT NOT NULL,
  "ref" JSONB NOT NULL,
  "tags" TEXT[] NOT NULL DEFAULT '{}',
  CONSTRAINT "catalog_node_real" CHECK ("dataOrigin" = 'real'),
  CONSTRAINT "catalog_node_type" CHECK ("kind" IN ('Artist', 'Track', 'Release', 'Label'))
);

ALTER TABLE "Relationship"
  ADD COLUMN "fromCatalogNodeId" TEXT REFERENCES "CatalogNode"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD COLUMN "toCatalogNodeId" TEXT REFERENCES "CatalogNode"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  DROP CONSTRAINT "relationship_endpoints",
  ADD CONSTRAINT "relationship_endpoints" CHECK (
    num_nonnulls("fromArtistId", "fromAliasId", "fromReleaseId", "fromLabelId", "fromCatalogNodeId") = 1
    AND num_nonnulls("toArtistId", "toAliasId", "toReleaseId", "toLabelId", "toCatalogNodeId") = 1
    AND (("fromCatalogNodeId" IS NULL AND "toCatalogNodeId" IS NULL)
         OR ("dataOrigin" = 'real' AND "fromCatalogNodeId" IS NOT NULL AND "toCatalogNodeId" IS NOT NULL))
  );

CREATE INDEX "Relationship_fromCatalogNodeId_idx" ON "Relationship"("fromCatalogNodeId");
CREATE INDEX "Relationship_toCatalogNodeId_idx" ON "Relationship"("toCatalogNodeId");

ALTER TABLE "InvestigationTask"
  ADD COLUMN "research" JSONB,
  ADD COLUMN "leaseUntil" TIMESTAMP(3),
  ADD COLUMN "leaseToken" TEXT;

ALTER TABLE "Finding" ADD COLUMN "similarityBasis" TEXT;
