ALTER TABLE "schools"
ADD COLUMN "isDemo" BOOLEAN NOT NULL DEFAULT FALSE,
ADD COLUMN "demoDatasetVersion" VARCHAR(40),
ADD COLUMN "demoProvisionedAt" TIMESTAMPTZ(6);

ALTER TABLE "schools"
ADD CONSTRAINT "schools_demo_markers_consistent_check"
CHECK (
  (
    "isDemo" = FALSE
    AND "demoDatasetVersion" IS NULL
    AND "demoProvisionedAt" IS NULL
  )
  OR
  (
    "isDemo" = TRUE
    AND "demoDatasetVersion" IS NOT NULL
    AND "demoProvisionedAt" IS NOT NULL
  )
);

CREATE INDEX "schools_isDemo_demoDatasetVersion_idx"
ON "schools" ("isDemo", "demoDatasetVersion");

-- Deliberately no school foreign key: reset atomically deletes and recreates the
-- marked demo tenant with the same UUID, while operation idempotency must survive.
CREATE TABLE "demo_school_operations" (
  "id" UUID NOT NULL,
  "actorUserId" UUID NOT NULL,
  "schoolId" UUID NOT NULL,
  "action" VARCHAR(20) NOT NULL,
  "datasetVersion" VARCHAR(40) NOT NULL,
  "idempotencyKey" VARCHAR(160) NOT NULL,
  "requestHash" VARCHAR(64) NOT NULL,
  "deliveryState" "CredentialDeliveryState" NOT NULL DEFAULT 'PENDING',
  "deliveryAttemptedAt" TIMESTAMPTZ(6),
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL,

  CONSTRAINT "demo_school_operations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "demo_school_operations_action_check"
    CHECK ("action" IN ('CREATE', 'RESET'))
);

CREATE UNIQUE INDEX "demo_school_operations_actorUserId_idempotencyKey_key"
ON "demo_school_operations" ("actorUserId", "idempotencyKey");

CREATE INDEX "demo_school_operations_schoolId_action_createdAt_idx"
ON "demo_school_operations" ("schoolId", "action", "createdAt");

ALTER TABLE "demo_school_operations"
ADD CONSTRAINT "demo_school_operations_actorUserId_fkey"
FOREIGN KEY ("actorUserId") REFERENCES "users"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;
