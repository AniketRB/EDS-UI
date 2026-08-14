ALTER TABLE "quizzes"
ADD COLUMN "availableFrom" TIMESTAMPTZ(6);

CREATE INDEX "quizzes_schoolId_status_availableFrom_idx"
ON "quizzes"("schoolId", "status", "availableFrom");
