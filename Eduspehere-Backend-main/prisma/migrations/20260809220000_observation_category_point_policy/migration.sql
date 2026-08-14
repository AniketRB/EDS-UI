ALTER TABLE "observation_tags"
  ADD COLUMN "minPoints" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "maxPoints" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "observations"
  ADD COLUMN "awardedPoints" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "observation_tag_assignments"
  ADD COLUMN "minPointsSnapshot" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "maxPointsSnapshot" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "awardedPoints" INTEGER NOT NULL DEFAULT 0;

UPDATE "observation_tags"
SET "minPoints" = 1, "maxPoints" = 3
WHERE "type" = 'PRAISE';

UPDATE "observation_tags"
SET "maxPoints" = 5
WHERE "type" = 'PRAISE'
  AND "slug" IN ('leadership', 'academic-improvement');
