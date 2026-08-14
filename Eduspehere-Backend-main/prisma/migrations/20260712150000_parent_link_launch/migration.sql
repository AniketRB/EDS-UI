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
  school."id",
  'parentLinks.enabled',
  TRUE,
  'Revocable one-child read-only parent links.',
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "schools" AS school
ON CONFLICT ("schoolId", "key") DO UPDATE
SET
  "enabled" = TRUE,
  "description" = EXCLUDED."description",
  "updatedAt" = CURRENT_TIMESTAMP;
