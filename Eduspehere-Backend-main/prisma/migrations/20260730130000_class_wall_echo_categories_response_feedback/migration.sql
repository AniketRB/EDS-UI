CREATE TYPE "EchoCategory" AS ENUM (
  'SUGGESTION',
  'FREE_THOUGHT',
  'SHOUTOUT'
);

CREATE TYPE "ResponseFeedbackTargetType" AS ENUM (
  'SPARK_RESPONSE',
  'QUIZ_QUESTION',
  'LEARNING_ACTIVITY'
);

CREATE TYPE "ResponseFeedbackTag" AS ENUM (
  'EASY',
  'DIFFICULT',
  'FUN',
  'INTERESTING',
  'LOGICAL',
  'CONFUSING',
  'THOUGHT_PROVOKING'
);

ALTER TABLE "echoes"
ADD COLUMN "category" "EchoCategory" NOT NULL DEFAULT 'FREE_THOUGHT';

CREATE TABLE "response_experience_feedback" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "schoolId" UUID NOT NULL,
  "studentId" UUID NOT NULL,
  "classSectionId" UUID,
  "targetType" "ResponseFeedbackTargetType" NOT NULL,
  "targetId" UUID NOT NULL,
  "parentId" UUID,
  "tags" "ResponseFeedbackTag"[] NOT NULL,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL,

  CONSTRAINT "response_experience_feedback_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "response_experience_feedback_tags_count_check"
    CHECK (cardinality("tags") BETWEEN 1 AND 3),
  CONSTRAINT "response_experience_feedback_difficulty_check"
    CHECK (NOT ('EASY' = ANY("tags") AND 'DIFFICULT' = ANY("tags")))
);

CREATE UNIQUE INDEX "response_experience_feedback_studentId_targetType_targetId_key"
ON "response_experience_feedback"("studentId", "targetType", "targetId");

CREATE INDEX "response_experience_feedback_schoolId_classSectionId_targetType_parentId_createdAt_idx"
ON "response_experience_feedback"("schoolId", "classSectionId", "targetType", "parentId", "createdAt");

CREATE INDEX "response_experience_feedback_studentId_createdAt_idx"
ON "response_experience_feedback"("studentId", "createdAt");

ALTER TABLE "response_experience_feedback"
ADD CONSTRAINT "response_experience_feedback_schoolId_fkey"
FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "response_experience_feedback"
ADD CONSTRAINT "response_experience_feedback_studentId_fkey"
FOREIGN KEY ("studentId") REFERENCES "student_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "response_experience_feedback"
ADD CONSTRAINT "response_experience_feedback_classSectionId_fkey"
FOREIGN KEY ("classSectionId") REFERENCES "class_sections"("id") ON DELETE SET NULL ON UPDATE CASCADE;
