ALTER TABLE "achievements"
ADD COLUMN "submittedByUserId" UUID,
ADD COLUMN "classSectionId" UUID,
ADD COLUMN "idempotencyKey" VARCHAR(160),
ADD COLUMN "requestHash" VARCHAR(64);

UPDATE "achievements" AS achievement
SET "submittedByUserId" = COALESCE(
  (
    SELECT teacher."userId"
    FROM "teacher_profiles" AS teacher
    WHERE teacher."id" = achievement."loggedByTeacherId"
  ),
  (
    SELECT student."userId"
    FROM "student_profiles" AS student
    WHERE student."id" = achievement."studentId"
  )
);

ALTER TABLE "achievements"
ALTER COLUMN "submittedByUserId" SET NOT NULL;

ALTER TABLE "achievements"
ADD CONSTRAINT "achievements_submittedByUserId_fkey"
FOREIGN KEY ("submittedByUserId") REFERENCES "users"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

UPDATE "achievements" AS achievement
SET "secondApproverUserId" = NULL
WHERE achievement."secondApproverUserId" IS NOT NULL
  AND NOT EXISTS (
    SELECT 1
    FROM "users" AS approver
    WHERE approver."id" = achievement."secondApproverUserId"
  );

ALTER TABLE "achievements"
ADD CONSTRAINT "achievements_secondApproverUserId_fkey"
FOREIGN KEY ("secondApproverUserId") REFERENCES "users"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

UPDATE "achievements" AS achievement
SET "classSectionId" = enrollment."classSectionId"
FROM "student_enrollments" AS enrollment
WHERE enrollment."studentId" = achievement."studentId"
  AND enrollment."isCurrent" = TRUE
  AND achievement."classSectionId" IS NULL;

ALTER TABLE "achievements"
ADD CONSTRAINT "achievements_classSectionId_fkey"
FOREIGN KEY ("classSectionId") REFERENCES "class_sections"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "achievements_classSectionId_status_createdAt_idx"
ON "achievements" ("classSectionId", "status", "createdAt");

CREATE UNIQUE INDEX "achievements_submittedByUserId_idempotencyKey_key"
ON "achievements" ("submittedByUserId", "idempotencyKey");

-- Rows created before the controlled workflow that claimed verification
-- without a verifier are returned to the review queue rather than trusted.
UPDATE "achievements"
SET
  "status" = 'SUBMITTED',
  "verifiedByTeacherId" = NULL,
  "verifiedAt" = NULL,
  "secondApproverUserId" = NULL
WHERE "status" IN ('VERIFIED', 'NEEDS_SECOND_APPROVAL')
  AND "verifiedByTeacherId" IS NULL;

-- Normalize legacy state combinations before installing the database guard.
UPDATE "achievements"
SET
  "verifiedByTeacherId" = NULL,
  "verifiedAt" = NULL,
  "secondApproverUserId" = NULL
WHERE "status" = 'SUBMITTED';

UPDATE "achievements"
SET
  "verifiedAt" = NULL,
  "secondApproverUserId" = NULL
WHERE "status" = 'NEEDS_SECOND_APPROVAL';

UPDATE "achievements"
SET "verifiedAt" = NULL
WHERE "status" = 'DECLINED';

ALTER TABLE "achievements"
ADD CONSTRAINT "achievements_verification_state_check"
CHECK (
  (
    "status" = 'SUBMITTED'
    AND "verifiedByTeacherId" IS NULL
    AND "secondApproverUserId" IS NULL
    AND "verifiedAt" IS NULL
  )
  OR
  (
    "status" = 'NEEDS_SECOND_APPROVAL'
    AND "verifiedByTeacherId" IS NOT NULL
    AND "secondApproverUserId" IS NULL
    AND "verifiedAt" IS NULL
  )
  OR
  (
    "status" = 'VERIFIED'
    AND "verifiedByTeacherId" IS NOT NULL
    AND "verifiedAt" IS NOT NULL
  )
  OR
  (
    "status" = 'DECLINED'
    AND "verifiedAt" IS NULL
  )
);

CREATE UNIQUE INDEX "activity_events_achievement_source_once_idx"
ON "activity_events" ("schoolId", "studentId", "type", "sourceType", "sourceId")
WHERE "sourceType" = 'ACHIEVEMENT' AND "sourceId" IS NOT NULL;

CREATE UNIQUE INDEX "notifications_achievement_submission_once_idx"
ON "notifications" ("schoolId", "sourceType", "sourceId")
WHERE "sourceType" = 'ACHIEVEMENT_SUBMITTED' AND "sourceId" IS NOT NULL;

CREATE UNIQUE INDEX "notifications_achievement_review_once_idx"
ON "notifications" ("schoolId", "sourceType", "sourceId")
WHERE "sourceType" = 'ACHIEVEMENT_REVIEW' AND "sourceId" IS NOT NULL;

CREATE UNIQUE INDEX "notifications_achievement_second_approval_once_idx"
ON "notifications" ("schoolId", "sourceType", "sourceId")
WHERE "sourceType" = 'ACHIEVEMENT_SECOND_APPROVAL' AND "sourceId" IS NOT NULL;

CREATE UNIQUE INDEX "badge_awards_first_achievement_once_idx"
ON "badge_awards" ("studentId", "type")
WHERE "type" = 'FIRST_ACHIEVEMENT_UPLOADED';

INSERT INTO "permissions" (
  "id",
  "schoolId",
  "slug",
  "name",
  "module",
  "description",
  "createdAt",
  "updatedAt"
)
SELECT
  gen_random_uuid(),
  school."id",
  permission.slug,
  permission.name,
  'recognition',
  permission.description,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "schools" AS school
CROSS JOIN (
  VALUES
    ('achievement:submit', 'Submit Achievements', 'Submit an evidence-backed achievement for an authorized student.'),
    ('achievement:verify', 'Verify Achievements', 'Review achievements only through current Class Teacher or secondary-approval authority.')
) AS permission(slug, name, description)
ON CONFLICT ("schoolId", "slug") DO NOTHING;

INSERT INTO "role_permissions" ("roleId", "permissionId", "createdAt")
SELECT role."id", permission."id", CURRENT_TIMESTAMP
FROM "roles" AS role
JOIN "permissions" AS permission
  ON permission."schoolId" = role."schoolId"
WHERE
  (role."slug" = 'principal' AND permission."slug" IN ('achievement:submit', 'achievement:verify'))
  OR (role."slug" = 'school-admin' AND permission."slug" IN ('achievement:submit', 'achievement:verify'))
  OR (role."slug" = 'student' AND permission."slug" = 'achievement:submit')
  OR
  (role."slug" = 'teacher' AND permission."slug" IN ('achievement:submit', 'achievement:verify'))
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
