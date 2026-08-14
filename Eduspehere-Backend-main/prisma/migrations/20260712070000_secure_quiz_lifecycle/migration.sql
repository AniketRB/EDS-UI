ALTER TABLE "quizzes"
ADD CONSTRAINT "quizzes_answer_key_after_deadline_check"
CHECK ("answerKeyUnlockAt" >= "deadline");

CREATE UNIQUE INDEX "activity_events_quiz_source_once_idx"
ON "activity_events" ("schoolId", "studentId", "type", "sourceType", "sourceId")
WHERE "sourceType" = 'QUIZ_ATTEMPT' AND "sourceId" IS NOT NULL;

CREATE UNIQUE INDEX "notifications_quiz_reminder_once_idx"
ON "notifications" ("schoolId", "sourceType", "sourceId")
WHERE "sourceType" = 'QUIZ_REMINDER' AND "sourceId" IS NOT NULL;

INSERT INTO "feature_flags" (
  "id",
  "schoolId",
  "key",
  "enabled",
  "description",
  "createdAt",
  "updatedAt"
)
SELECT
  gen_random_uuid(),
  "id",
  'quiz.enabled',
  TRUE,
  'Secure mapped-teacher quizzes with locked answer keys and auto-scoring.',
  NOW(),
  NOW()
FROM "schools"
ON CONFLICT ("schoolId", "key") DO UPDATE
SET
  "enabled" = TRUE,
  "description" = EXCLUDED."description",
  "updatedAt" = NOW();
