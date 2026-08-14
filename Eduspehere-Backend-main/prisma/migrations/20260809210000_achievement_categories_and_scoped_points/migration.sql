CREATE TABLE "achievement_categories" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "schoolId" UUID NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "slug" VARCHAR(120) NOT NULL,
  "minPoints" INTEGER NOT NULL,
  "maxPoints" INTEGER NOT NULL,
  "growthWeight" DECIMAL(5,2) NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "achievement_categories_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "achievement_categories_schoolId_fkey"
    FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE,
  CONSTRAINT "achievement_categories_point_range_check"
    CHECK ("minPoints" >= 0 AND "maxPoints" >= 1 AND "maxPoints" >= "minPoints" AND "maxPoints" <= 10000),
  CONSTRAINT "achievement_categories_growth_weight_check"
    CHECK ("growthWeight" > 0 AND "growthWeight" <= 100)
);

CREATE UNIQUE INDEX "achievement_categories_schoolId_slug_key"
  ON "achievement_categories"("schoolId", "slug");
CREATE INDEX "achievement_categories_schoolId_isActive_sortOrder_idx"
  ON "achievement_categories"("schoolId", "isActive", "sortOrder");

INSERT INTO "achievement_categories"
  ("schoolId", "name", "slug", "minPoints", "maxPoints", "growthWeight", "sortOrder")
SELECT school."id", seed."name", seed."slug", seed."minPoints", seed."maxPoints",
       seed."growthWeight", seed."sortOrder"
FROM "schools" school
CROSS JOIN (VALUES
  ('Academic', 'academic', 1, 20, 20.00, 10),
  ('Sports', 'sports', 1, 20, 20.00, 20),
  ('Arts & Culture', 'arts-culture', 1, 20, 20.00, 30),
  ('Leadership & Service', 'leadership-service', 1, 20, 20.00, 40),
  ('Innovation', 'innovation', 1, 20, 20.00, 50)
) AS seed("name", "slug", "minPoints", "maxPoints", "growthWeight", "sortOrder");

INSERT INTO "achievement_categories"
  ("schoolId", "name", "slug", "minPoints", "maxPoints", "growthWeight", "sortOrder")
SELECT DISTINCT section."schoolId", achievement."category",
       'legacy-' || substr(md5(lower(achievement."category")), 1, 24),
       1, 20, 20.00, 1000
FROM "achievements" achievement
JOIN "class_sections" section ON section."id" = achievement."classSectionId"
WHERE NOT EXISTS (
  SELECT 1 FROM "achievement_categories" category
  WHERE category."schoolId" = section."schoolId"
    AND lower(category."name") = lower(achievement."category")
);

ALTER TABLE "achievements"
  ADD COLUMN "categoryId" UUID,
  ADD COLUMN "categoryMinPoints" INTEGER,
  ADD COLUMN "categoryMaxPoints" INTEGER,
  ADD COLUMN "categoryGrowthWeight" DECIMAL(5,2),
  ADD COLUMN "awardedPoints" INTEGER;

UPDATE "achievements" achievement
SET "categoryId" = category."id",
    "categoryMinPoints" = category."minPoints",
    "categoryMaxPoints" = category."maxPoints",
    "categoryGrowthWeight" = category."growthWeight"
FROM "class_sections" section, "achievement_categories" category
WHERE section."id" = achievement."classSectionId"
  AND category."schoolId" = section."schoolId"
  AND lower(category."name") = lower(achievement."category");

ALTER TABLE "achievements"
  ADD CONSTRAINT "achievements_categoryId_fkey"
  FOREIGN KEY ("categoryId") REFERENCES "achievement_categories"("id") ON DELETE RESTRICT;
ALTER TABLE "achievements"
  ADD CONSTRAINT "achievements_awarded_points_check"
  CHECK (
    "awardedPoints" IS NULL OR
    ("categoryMinPoints" IS NOT NULL AND "categoryMaxPoints" IS NOT NULL AND
     "awardedPoints" BETWEEN "categoryMinPoints" AND "categoryMaxPoints")
  );
CREATE INDEX "achievements_categoryId_idx" ON "achievements"("categoryId");

CREATE UNIQUE INDEX "activity_events_verified_achievement_source_key"
  ON "activity_events"("schoolId", "sourceId")
  WHERE "type" = 'ACHIEVEMENT_VERIFIED'
    AND "sourceType" = 'ACHIEVEMENT'
    AND "sourceId" IS NOT NULL;
