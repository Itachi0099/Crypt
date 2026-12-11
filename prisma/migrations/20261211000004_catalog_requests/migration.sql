CREATE TABLE "CatalogRequestGate" (
  "source" TEXT PRIMARY KEY,
  "token" TEXT,
  "leaseUntil" TIMESTAMPTZ NOT NULL DEFAULT '-infinity',
  "nextAt" TIMESTAMPTZ NOT NULL DEFAULT '-infinity'
);

CREATE TABLE "CatalogResponse" (
  "key" TEXT PRIMARY KEY,
  "data" JSONB NOT NULL,
  "freshUntil" TIMESTAMPTZ NOT NULL,
  "expiresAt" TIMESTAMPTZ NOT NULL
);

CREATE INDEX "CatalogResponse_expiresAt_idx" ON "CatalogResponse"("expiresAt");
