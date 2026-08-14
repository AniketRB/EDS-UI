ALTER TABLE "resources"
ADD COLUMN "pollOptions" JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE "homework_submissions"
ADD COLUMN "pollOptionId" VARCHAR(80);

ALTER TABLE "homework_submissions"
ADD CONSTRAINT "homework_submissions_poll_option_shape_check"
CHECK ("pollOptionId" IS NULL OR length("pollOptionId") BETWEEN 1 AND 80);
