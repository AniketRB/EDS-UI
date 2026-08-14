ALTER TABLE "notification_recipients"
ADD CONSTRAINT "notification_recipients_reminder_count_check"
CHECK ("reminderCount" BETWEEN 0 AND 2);

CREATE UNIQUE INDEX "notifications_announcement_ack_reminder_stage_once_idx"
ON "notifications" ("schoolId", "sourceType", "sourceId")
WHERE "sourceType" IN (
  'ANNOUNCEMENT_ACK_REMINDER_24H',
  'ANNOUNCEMENT_ACK_REMINDER_48H'
) AND "sourceId" IS NOT NULL;

CREATE INDEX "notification_recipients_ack_reminder_scan_idx"
ON "notification_recipients" ("notificationId", "reminderCount")
WHERE "acknowledgedAt" IS NULL;
