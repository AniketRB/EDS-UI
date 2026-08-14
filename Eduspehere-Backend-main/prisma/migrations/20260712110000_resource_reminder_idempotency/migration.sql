CREATE UNIQUE INDEX "notifications_resource_reminder_once_idx"
ON "notifications" ("schoolId", "sourceType", "sourceId")
WHERE "sourceType" = 'RESOURCE_REMINDER' AND "sourceId" IS NOT NULL;
