CREATE TYPE "TeacherNoticeTargetType" AS ENUM (
  'WHOLE_CLASS',
  'INDIVIDUAL_STUDENTS',
  'ALL_MY_CLASSES'
);

CREATE TABLE "teacher_notices" (
  "id" UUID NOT NULL,
  "schoolId" UUID NOT NULL,
  "teacherUserId" UUID NOT NULL,
  "notificationId" UUID NOT NULL,
  "idempotencyKey" VARCHAR(160) NOT NULL,
  "requestHash" VARCHAR(64) NOT NULL,
  "targetType" "TeacherNoticeTargetType" NOT NULL,
  "subject" VARCHAR(180) NOT NULL,
  "body" TEXT NOT NULL,
  "urgent" BOOLEAN NOT NULL DEFAULT FALSE,
  "recipientCount" INTEGER NOT NULL,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "teacher_notices_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "teacher_notices_subject_check"
    CHECK (length(btrim("subject")) BETWEEN 2 AND 180),
  CONSTRAINT "teacher_notices_body_check"
    CHECK (length(btrim("body")) BETWEEN 1 AND 5000),
  CONSTRAINT "teacher_notices_recipient_count_check"
    CHECK ("recipientCount" > 0)
);

CREATE TABLE "teacher_notice_classes" (
  "teacherNoticeId" UUID NOT NULL,
  "classSectionId" UUID NOT NULL,
  "displayNameSnapshot" VARCHAR(80) NOT NULL,

  CONSTRAINT "teacher_notice_classes_pkey"
    PRIMARY KEY ("teacherNoticeId", "classSectionId")
);

CREATE TABLE "teacher_notice_students" (
  "teacherNoticeId" UUID NOT NULL,
  "studentId" UUID NOT NULL,
  "fullNameSnapshot" VARCHAR(160) NOT NULL,
  "rollNoSnapshot" VARCHAR(40),

  CONSTRAINT "teacher_notice_students_pkey"
    PRIMARY KEY ("teacherNoticeId", "studentId")
);

CREATE UNIQUE INDEX "teacher_notices_notificationId_key"
ON "teacher_notices"("notificationId");

CREATE UNIQUE INDEX "teacher_notices_teacherUserId_idempotencyKey_key"
ON "teacher_notices"("teacherUserId", "idempotencyKey");

CREATE INDEX "teacher_notices_schoolId_createdAt_idx"
ON "teacher_notices"("schoolId", "createdAt");

CREATE INDEX "teacher_notices_teacherUserId_createdAt_idx"
ON "teacher_notices"("teacherUserId", "createdAt");

CREATE INDEX "teacher_notice_classes_classSectionId_idx"
ON "teacher_notice_classes"("classSectionId");

CREATE INDEX "teacher_notice_students_studentId_idx"
ON "teacher_notice_students"("studentId");

ALTER TABLE "teacher_notices"
ADD CONSTRAINT "teacher_notices_schoolId_fkey"
FOREIGN KEY ("schoolId") REFERENCES "schools"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "teacher_notices"
ADD CONSTRAINT "teacher_notices_teacherUserId_fkey"
FOREIGN KEY ("teacherUserId") REFERENCES "users"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "teacher_notices"
ADD CONSTRAINT "teacher_notices_notificationId_fkey"
FOREIGN KEY ("notificationId") REFERENCES "notifications"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "teacher_notice_classes"
ADD CONSTRAINT "teacher_notice_classes_teacherNoticeId_fkey"
FOREIGN KEY ("teacherNoticeId") REFERENCES "teacher_notices"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "teacher_notice_classes"
ADD CONSTRAINT "teacher_notice_classes_classSectionId_fkey"
FOREIGN KEY ("classSectionId") REFERENCES "class_sections"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "teacher_notice_students"
ADD CONSTRAINT "teacher_notice_students_teacherNoticeId_fkey"
FOREIGN KEY ("teacherNoticeId") REFERENCES "teacher_notices"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "teacher_notice_students"
ADD CONSTRAINT "teacher_notice_students_studentId_fkey"
FOREIGN KEY ("studentId") REFERENCES "student_profiles"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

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
  'notifications:compose',
  'Compose Teacher Notices',
  'communications',
  'Compose permanent notices for actively enrolled students in live teaching mappings.',
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "schools" AS school
ON CONFLICT ("schoolId", "slug") DO UPDATE
SET
  "name" = EXCLUDED."name",
  "module" = EXCLUDED."module",
  "description" = EXCLUDED."description",
  "updatedAt" = CURRENT_TIMESTAMP;

INSERT INTO "role_permissions" ("roleId", "permissionId", "createdAt")
SELECT
  role."id",
  permission."id",
  CURRENT_TIMESTAMP
FROM "roles" AS role
JOIN "permissions" AS permission
  ON permission."schoolId" = role."schoolId"
  AND permission."slug" = 'notifications:compose'
WHERE role."slug" = 'teacher'
  AND role."isSystem" = TRUE
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
