CREATE UNIQUE INDEX "notifications_growth_tier2_overdue_once_idx"
ON "notifications" ("schoolId", "sourceType", "sourceId")
WHERE "sourceType" = 'GROWTH_TIER2_OVERDUE' AND "sourceId" IS NOT NULL;
