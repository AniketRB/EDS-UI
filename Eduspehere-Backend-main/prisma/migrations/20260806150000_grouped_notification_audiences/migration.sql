ALTER TABLE "notifications"
ADD COLUMN "allStudents" BOOLEAN NOT NULL DEFAULT FALSE,
ADD COLUMN "audienceSize" INTEGER NOT NULL DEFAULT 0;

UPDATE "notifications" notification
SET "audienceSize" = delivery."recipientCount"
FROM (
    SELECT "notificationId", COUNT(*)::integer AS "recipientCount"
    FROM "notification_recipients"
    GROUP BY "notificationId"
) delivery
WHERE delivery."notificationId" = notification."id";

CREATE TABLE "notification_class_audiences" (
    "id" UUID NOT NULL,
    "notificationId" UUID NOT NULL,
    "classSectionId" UUID NOT NULL,
    CONSTRAINT "notification_class_audiences_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "notifications_schoolId_allStudents_createdAt_idx"
ON "notifications"("schoolId", "allStudents", "createdAt");

CREATE UNIQUE INDEX "notification_class_audiences_notificationId_classSectionId_key"
ON "notification_class_audiences"("notificationId", "classSectionId");

CREATE INDEX "notification_class_audiences_classSectionId_notificationId_idx"
ON "notification_class_audiences"("classSectionId", "notificationId");

WITH duplicates AS (
    SELECT
        "notificationId",
        "studentId",
        MIN("id"::text)::uuid AS "keepId",
        MAX("readAt") AS "readAt",
        MAX("acknowledgedAt") AS "acknowledgedAt",
        MAX("reminderCount") AS "reminderCount"
    FROM "notification_recipients"
    WHERE "studentId" IS NOT NULL
    GROUP BY "notificationId", "studentId"
    HAVING COUNT(*) > 1
)
UPDATE "notification_recipients" recipient
SET
    "readAt" = duplicates."readAt",
    "acknowledgedAt" = duplicates."acknowledgedAt",
    "reminderCount" = duplicates."reminderCount"
FROM duplicates
WHERE recipient."id" = duplicates."keepId";

WITH duplicates AS (
    SELECT "notificationId", "studentId", MIN("id"::text)::uuid AS "keepId"
    FROM "notification_recipients"
    WHERE "studentId" IS NOT NULL
    GROUP BY "notificationId", "studentId"
    HAVING COUNT(*) > 1
)
DELETE FROM "notification_recipients" recipient
USING duplicates
WHERE recipient."notificationId" = duplicates."notificationId"
  AND recipient."studentId" = duplicates."studentId"
  AND recipient."id" <> duplicates."keepId";

WITH duplicates AS (
    SELECT
        "notificationId",
        "userId",
        MIN("id"::text)::uuid AS "keepId",
        MAX("readAt") AS "readAt",
        MAX("acknowledgedAt") AS "acknowledgedAt",
        MAX("reminderCount") AS "reminderCount"
    FROM "notification_recipients"
    WHERE "userId" IS NOT NULL
    GROUP BY "notificationId", "userId"
    HAVING COUNT(*) > 1
)
UPDATE "notification_recipients" recipient
SET
    "readAt" = duplicates."readAt",
    "acknowledgedAt" = duplicates."acknowledgedAt",
    "reminderCount" = duplicates."reminderCount"
FROM duplicates
WHERE recipient."id" = duplicates."keepId";

WITH duplicates AS (
    SELECT "notificationId", "userId", MIN("id"::text)::uuid AS "keepId"
    FROM "notification_recipients"
    WHERE "userId" IS NOT NULL
    GROUP BY "notificationId", "userId"
    HAVING COUNT(*) > 1
)
DELETE FROM "notification_recipients" recipient
USING duplicates
WHERE recipient."notificationId" = duplicates."notificationId"
  AND recipient."userId" = duplicates."userId"
  AND recipient."id" <> duplicates."keepId";

CREATE UNIQUE INDEX "notification_recipients_notificationId_studentId_key"
ON "notification_recipients"("notificationId", "studentId");

CREATE UNIQUE INDEX "notification_recipients_notificationId_userId_key"
ON "notification_recipients"("notificationId", "userId");

ALTER TABLE "notification_class_audiences"
ADD CONSTRAINT "notification_class_audiences_notificationId_fkey"
FOREIGN KEY ("notificationId") REFERENCES "notifications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "notification_class_audiences"
ADD CONSTRAINT "notification_class_audiences_classSectionId_fkey"
FOREIGN KEY ("classSectionId") REFERENCES "class_sections"("id") ON DELETE CASCADE ON UPDATE CASCADE;
