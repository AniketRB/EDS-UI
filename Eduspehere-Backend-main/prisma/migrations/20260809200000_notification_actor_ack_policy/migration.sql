ALTER TABLE "notifications"
ADD COLUMN "actorUserId" UUID,
ADD COLUMN "requiresAcknowledgement" BOOLEAN NOT NULL DEFAULT false;

UPDATE "notifications" notification
SET
  "actorUserId" = notice."teacherUserId",
  "requiresAcknowledgement" = true
FROM "teacher_notices" notice
WHERE notice."notificationId" = notification."id";

UPDATE "notifications" notification
SET
  "actorUserId" = announcement."authorUserId",
  "requiresAcknowledgement" = announcement."requiresAck"
FROM "announcements" announcement
WHERE notification."sourceId" = announcement."id"
  AND notification."sourceType" IN (
    'Announcement',
    'ANNOUNCEMENT_ACK_REMINDER_24H',
    'ANNOUNCEMENT_ACK_REMINDER_48H'
  );

CREATE INDEX "notifications_actorUserId_idx" ON "notifications"("actorUserId");

ALTER TABLE "notifications"
ADD CONSTRAINT "notifications_actorUserId_fkey"
FOREIGN KEY ("actorUserId") REFERENCES "users"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
