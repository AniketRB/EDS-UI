ALTER TABLE "users"
  ADD COLUMN "username" VARCHAR(80),
  ADD COLUMN "normalizedUsername" VARCHAR(80),
  ADD COLUMN "emailVerifiedAt" TIMESTAMPTZ(6);

CREATE UNIQUE INDEX "users_normalizedUsername_key" ON "users"("normalizedUsername");

-- Preserve legacy student accounts during rollout. Their existing password is
-- retained, while a stable username is added so email is no longer required
-- for sign-in. New accounts use the friendlier generated word format.
UPDATE "users" AS u
SET
  "username" = CONCAT(
    UPPER(REGEXP_REPLACE(s."code", '[^A-Za-z0-9]', '', 'g')),
    '-STU-',
    UPPER(SUBSTRING(REPLACE(u."id"::text, '-', '') FROM 1 FOR 6))
  ),
  "normalizedUsername" = LOWER(CONCAT(
    REGEXP_REPLACE(s."code", '[^A-Za-z0-9]', '', 'g'),
    '-STU-',
    SUBSTRING(REPLACE(u."id"::text, '-', '') FROM 1 FOR 6)
  ))
FROM "schools" AS s
WHERE u."schoolId" = s."id"
  AND u."kind" = 'STUDENT'
  AND u."username" IS NULL;

ALTER TABLE "student_profiles" ADD COLUMN "studentCode" VARCHAR(40);

UPDATE "student_profiles" AS sp
SET "studentCode" = CONCAT(
  UPPER(REGEXP_REPLACE(s."code", '[^A-Za-z0-9]', '', 'g')),
  '-',
  UPPER(SUBSTRING(REPLACE(sp."id"::text, '-', '') FROM 1 FOR 8))
)
FROM "schools" AS s
WHERE sp."schoolId" = s."id"
  AND sp."studentCode" IS NULL;

CREATE UNIQUE INDEX "student_profiles_schoolId_studentCode_key"
  ON "student_profiles"("schoolId", "studentCode");

-- Roll number belongs to an enrollment, not the student's lifelong identity.
-- The enrollment table already enforces uniqueness per class section.
DROP INDEX IF EXISTS "student_profiles_schoolId_rollNo_key";
DROP INDEX IF EXISTS "student_profiles_schoolId_rollNo_ci_key";

CREATE TABLE "password_reset_tokens" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "tokenHash" VARCHAR(64) NOT NULL,
  "expiresAt" TIMESTAMPTZ(6) NOT NULL,
  "usedAt" TIMESTAMPTZ(6),
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "password_reset_tokens_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "password_reset_tokens_userId_fkey" FOREIGN KEY ("userId")
    REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "password_reset_tokens_tokenHash_key" ON "password_reset_tokens"("tokenHash");
CREATE INDEX "password_reset_tokens_userId_expiresAt_idx" ON "password_reset_tokens"("userId", "expiresAt");

CREATE TABLE "recovery_email_verification_tokens" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "email" VARCHAR(160) NOT NULL,
  "tokenHash" VARCHAR(64) NOT NULL,
  "expiresAt" TIMESTAMPTZ(6) NOT NULL,
  "usedAt" TIMESTAMPTZ(6),
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "recovery_email_verification_tokens_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "recovery_email_verification_tokens_userId_fkey" FOREIGN KEY ("userId")
    REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "recovery_email_verification_tokens_tokenHash_key"
  ON "recovery_email_verification_tokens"("tokenHash");
CREATE INDEX "recovery_email_verification_tokens_userId_expiresAt_idx"
  ON "recovery_email_verification_tokens"("userId", "expiresAt");
