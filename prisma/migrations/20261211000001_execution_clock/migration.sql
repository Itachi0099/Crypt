ALTER TABLE "Investigation" ADD COLUMN "activeSince" TIMESTAMP(3);
ALTER TABLE "Investigation" ADD COLUMN "activeMillis" INTEGER NOT NULL DEFAULT 0;
UPDATE "Investigation" SET "activeSince" = "startedAt" WHERE "state" = 'running';

CREATE FUNCTION crypt_keep_review_history() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Relationship review history is append-only' USING ERRCODE = '23514';
END;
$$;

CREATE TRIGGER crypt_review_immutable
  BEFORE UPDATE ON "RelationshipReview" FOR EACH ROW EXECUTE FUNCTION crypt_keep_review_history();
