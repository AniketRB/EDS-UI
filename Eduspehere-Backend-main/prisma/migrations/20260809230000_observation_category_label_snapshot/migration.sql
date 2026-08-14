ALTER TABLE "observation_tag_assignments"
  ADD COLUMN "labelSnapshot" VARCHAR(120);

UPDATE "observation_tag_assignments" AS assignment
SET "labelSnapshot" = tag."label"
FROM "observation_tags" AS tag
WHERE tag."id" = assignment."tagId";

ALTER TABLE "observation_tag_assignments"
  ALTER COLUMN "labelSnapshot" SET NOT NULL;
