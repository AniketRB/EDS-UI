ALTER TABLE "announcements"
  ADD COLUMN "idempotencyKey" VARCHAR(160),
  ADD COLUMN "requestHash" VARCHAR(64);

CREATE UNIQUE INDEX "announcements_authorUserId_idempotencyKey_key"
ON "announcements"("authorUserId", "idempotencyKey");
