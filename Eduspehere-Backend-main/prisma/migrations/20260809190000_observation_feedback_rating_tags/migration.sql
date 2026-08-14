ALTER TABLE "observations"
ADD COLUMN "rating" INTEGER;

UPDATE "observations"
SET
  "note" = COALESCE(NULLIF(BTRIM("note"), ''), 'Legacy observation feedback unavailable.'),
  "rating" = 5;

ALTER TABLE "observations"
ALTER COLUMN "note" SET NOT NULL,
ALTER COLUMN "rating" SET NOT NULL;

ALTER TABLE "observations"
ADD CONSTRAINT "observations_rating_check"
CHECK ("rating" BETWEEN 0 AND 10);

CREATE TABLE "observation_tag_assignments" (
  "observationId" UUID NOT NULL,
  "tagId" UUID NOT NULL,
  CONSTRAINT "observation_tag_assignments_pkey" PRIMARY KEY ("observationId", "tagId"),
  CONSTRAINT "observation_tag_assignments_observationId_fkey"
    FOREIGN KEY ("observationId") REFERENCES "observations"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "observation_tag_assignments_tagId_fkey"
    FOREIGN KEY ("tagId") REFERENCES "observation_tags"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "observation_tag_assignments_tagId_idx"
ON "observation_tag_assignments"("tagId");

INSERT INTO "observation_tag_assignments" ("observationId", "tagId")
SELECT "id", "tagId"
FROM "observations"
WHERE "tagId" IS NOT NULL
ON CONFLICT DO NOTHING;
