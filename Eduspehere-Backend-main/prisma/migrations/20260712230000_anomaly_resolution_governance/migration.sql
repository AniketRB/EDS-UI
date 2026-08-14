ALTER TABLE "anomaly_flags"
ADD COLUMN "resolvedByUserId" UUID,
ADD COLUMN "resolutionReason" VARCHAR(500),
ADD COLUMN "updatedAt" TIMESTAMPTZ(6);

UPDATE "anomaly_flags"
SET "updatedAt" = "createdAt"
WHERE "updatedAt" IS NULL;

ALTER TABLE "anomaly_flags"
ALTER COLUMN "updatedAt" SET NOT NULL;

ALTER TABLE "anomaly_flags"
ADD CONSTRAINT "anomaly_flags_resolvedByUserId_fkey"
FOREIGN KEY ("resolvedByUserId") REFERENCES "users"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "anomaly_flags_resolvedAt_createdAt_idx"
ON "anomaly_flags" ("resolvedAt", "createdAt");

UPDATE "anomaly_flags"
SET "resolutionReason" = 'Resolved before anomaly-governance auditing was introduced'
WHERE "resolvedAt" IS NOT NULL;

ALTER TABLE "anomaly_flags"
ADD CONSTRAINT "anomaly_flags_resolution_metadata_check"
CHECK (
  ("resolvedAt" IS NULL AND "resolvedByUserId" IS NULL AND "resolutionReason" IS NULL)
  OR
  (
    "resolvedAt" IS NOT NULL
    AND length(btrim("resolutionReason")) >= 8
    AND (
      "resolvedByUserId" IS NOT NULL
      OR "resolutionReason" = 'Resolved before anomaly-governance auditing was introduced'
    )
  )
);
