ALTER TABLE "wall_posts"
ADD COLUMN "idempotencyKey" VARCHAR(160),
ADD COLUMN "requestHash" VARCHAR(64),
ADD COLUMN "sourceType" VARCHAR(80),
ADD COLUMN "sourceId" UUID,
ADD COLUMN "reviewDeadlineAt" TIMESTAMPTZ(6),
ADD COLUMN "archivedAt" TIMESTAMPTZ(6);

UPDATE "wall_posts"
SET "reviewDeadlineAt" = "createdAt" + INTERVAL '48 hours'
WHERE "status" = 'PENDING_REVIEW'
  AND "reviewDeadlineAt" IS NULL;

UPDATE "wall_posts"
SET
  "public" = TRUE,
  "publishedAt" = COALESCE("publishedAt", "updatedAt")
WHERE "status" = 'PUBLISHED';

UPDATE "wall_posts"
SET
  "public" = FALSE,
  "publishedAt" = NULL
WHERE "status" <> 'PUBLISHED';

UPDATE "wall_posts"
SET "archivedAt" = COALESCE("archivedAt", "updatedAt")
WHERE "status" = 'ARCHIVED';

ALTER TABLE "wall_posts"
ADD CONSTRAINT "wall_posts_authorUserId_fkey"
FOREIGN KEY ("authorUserId") REFERENCES "users"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "wall_post_reviews"
ADD CONSTRAINT "wall_post_reviews_reviewerUserId_fkey"
FOREIGN KEY ("reviewerUserId") REFERENCES "users"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

CREATE UNIQUE INDEX "wall_posts_authorUserId_idempotencyKey_key"
ON "wall_posts" ("authorUserId", "idempotencyKey");

CREATE INDEX "wall_posts_schoolId_status_reviewDeadlineAt_idx"
ON "wall_posts" ("schoolId", "status", "reviewDeadlineAt");

ALTER TABLE "wall_posts"
ADD CONSTRAINT "wall_posts_retry_hash_check"
CHECK (
  ("idempotencyKey" IS NULL AND "requestHash" IS NULL)
  OR
  ("idempotencyKey" IS NOT NULL AND "requestHash" IS NOT NULL)
);

ALTER TABLE "wall_posts"
ADD CONSTRAINT "wall_posts_source_pair_check"
CHECK (
  ("sourceType" IS NULL AND "sourceId" IS NULL)
  OR
  ("sourceType" IS NOT NULL AND "sourceId" IS NOT NULL)
);

ALTER TABLE "wall_posts"
ADD CONSTRAINT "wall_posts_publication_state_check"
CHECK (
  (
    "status" = 'PUBLISHED'
    AND "public" = TRUE
    AND "publishedAt" IS NOT NULL
    AND "archivedAt" IS NULL
  )
  OR
  (
    "status" = 'ARCHIVED'
    AND "public" = FALSE
    AND "publishedAt" IS NULL
    AND "archivedAt" IS NOT NULL
  )
  OR
  (
    "status" NOT IN ('PUBLISHED', 'ARCHIVED')
    AND "public" = FALSE
    AND "publishedAt" IS NULL
    AND "archivedAt" IS NULL
  )
);

CREATE TABLE "wall_post_students" (
  "postId" UUID NOT NULL,
  "studentId" UUID NOT NULL,

  CONSTRAINT "wall_post_students_pkey" PRIMARY KEY ("postId", "studentId")
);

ALTER TABLE "wall_post_students"
ADD CONSTRAINT "wall_post_students_postId_fkey"
FOREIGN KEY ("postId") REFERENCES "wall_posts"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "wall_post_students"
ADD CONSTRAINT "wall_post_students_studentId_fkey"
FOREIGN KEY ("studentId") REFERENCES "student_profiles"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "wall_post_students_studentId_idx"
ON "wall_post_students" ("studentId");

CREATE TABLE "student_publication_consents" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "schoolId" UUID NOT NULL,
  "studentId" UUID NOT NULL,
  "purpose" VARCHAR(80) NOT NULL DEFAULT 'SCHOOL_WALL',
  "guardianName" VARCHAR(160) NOT NULL,
  "evidenceUrl" TEXT,
  "recordedByUserId" UUID NOT NULL,
  "grantedAt" TIMESTAMPTZ(6) NOT NULL,
  "expiresAt" TIMESTAMPTZ(6),
  "isCurrent" BOOLEAN NOT NULL DEFAULT TRUE,
  "revokedAt" TIMESTAMPTZ(6),
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "student_publication_consents_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "student_publication_consents"
ADD CONSTRAINT "student_publication_consents_schoolId_fkey"
FOREIGN KEY ("schoolId") REFERENCES "schools"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "student_publication_consents"
ADD CONSTRAINT "student_publication_consents_studentId_fkey"
FOREIGN KEY ("studentId") REFERENCES "student_profiles"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "student_publication_consents"
ADD CONSTRAINT "student_publication_consents_recordedByUserId_fkey"
FOREIGN KEY ("recordedByUserId") REFERENCES "users"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "student_publication_consents"
ADD CONSTRAINT "student_publication_consents_window_check"
CHECK (
  ("expiresAt" IS NULL OR "expiresAt" > "grantedAt")
  AND
  (
    ("isCurrent" = TRUE AND "revokedAt" IS NULL)
    OR
    ("isCurrent" = FALSE AND "revokedAt" IS NOT NULL)
  )
);

CREATE UNIQUE INDEX "student_publication_consents_one_current_idx"
ON "student_publication_consents" ("studentId", "purpose")
WHERE "isCurrent" = TRUE;

CREATE INDEX "student_publication_consents_schoolId_purpose_isCurrent_idx"
ON "student_publication_consents" ("schoolId", "purpose", "isCurrent");

CREATE INDEX "student_publication_consents_studentId_purpose_isCurrent_idx"
ON "student_publication_consents" ("studentId", "purpose", "isCurrent");

CREATE UNIQUE INDEX "notifications_wall_review_timeout_once_idx"
ON "notifications" ("schoolId", "sourceType", "sourceId")
WHERE "sourceType" = 'WALL_REVIEW_TIMEOUT' AND "sourceId" IS NOT NULL;
