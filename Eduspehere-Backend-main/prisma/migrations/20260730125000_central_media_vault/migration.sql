ALTER TABLE "spark_media_assets"
RENAME TO "media_assets";

ALTER TABLE "spark_media_library_items"
RENAME TO "media_library_items";

ALTER INDEX "spark_media_assets_pkey"
RENAME TO "media_assets_pkey";

ALTER INDEX "spark_media_assets_schoolId_checksum_key"
RENAME TO "media_assets_schoolId_checksum_key";

ALTER INDEX "spark_media_assets_schoolId_createdAt_idx"
RENAME TO "media_assets_schoolId_createdAt_idx";

ALTER INDEX "spark_media_library_items_pkey"
RENAME TO "media_library_items_pkey";

ALTER INDEX "spark_media_library_items_userId_assetId_key"
RENAME TO "media_library_items_userId_assetId_key";

ALTER INDEX "spark_media_library_items_schoolId_userId_createdAt_idx"
RENAME TO "media_library_items_schoolId_userId_createdAt_idx";

ALTER TABLE "media_assets"
RENAME CONSTRAINT "spark_media_assets_schoolId_fkey"
TO "media_assets_schoolId_fkey";

ALTER TABLE "media_library_items"
RENAME CONSTRAINT "spark_media_library_items_schoolId_fkey"
TO "media_library_items_schoolId_fkey";

ALTER TABLE "media_library_items"
RENAME CONSTRAINT "spark_media_library_items_userId_fkey"
TO "media_library_items_userId_fkey";

ALTER TABLE "media_library_items"
RENAME CONSTRAINT "spark_media_library_items_assetId_fkey"
TO "media_library_items_assetId_fkey";

INSERT INTO "permissions" (
  "id",
  "schoolId",
  "slug",
  "name",
  "module",
  "description",
  "createdAt",
  "updatedAt"
)
SELECT
  gen_random_uuid(),
  school."id",
  'media:manage-own',
  'Manage Own Media Vault',
  'media',
  'Upload and reuse images from the signed-in staff member''s own school media vault.',
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "schools" AS school
ON CONFLICT ("schoolId", "slug") DO UPDATE
SET
  "name" = EXCLUDED."name",
  "module" = EXCLUDED."module",
  "description" = EXCLUDED."description",
  "updatedAt" = CURRENT_TIMESTAMP;

INSERT INTO "role_permissions" ("roleId", "permissionId", "createdAt")
SELECT role."id", permission."id", CURRENT_TIMESTAMP
FROM "roles" AS role
JOIN "permissions" AS permission
  ON permission."schoolId" = role."schoolId"
 AND permission."slug" = 'media:manage-own'
WHERE role."slug" IN ('principal', 'school-admin', 'teacher')
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
