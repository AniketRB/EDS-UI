CREATE UNIQUE INDEX "notifications_spark_streak_risk_prompt_once_idx"
ON "notifications" ("schoolId", "sourceType", "sourceId")
WHERE "sourceType" = 'SPARK_STREAK_RISK' AND "sourceId" IS NOT NULL;
