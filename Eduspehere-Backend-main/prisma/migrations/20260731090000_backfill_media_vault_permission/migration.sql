-- Repair tenants that existed before the centralized Media Vault permission
-- was introduced. Both inserts are idempotent and preserve existing grants.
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
