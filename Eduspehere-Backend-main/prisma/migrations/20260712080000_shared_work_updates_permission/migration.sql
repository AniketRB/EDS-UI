-- Existing tenants receive the new read-only privacy boundary for administrator
-- access to explicitly shared teacher work updates. New tenants receive the
-- same permission from the onboarding defaults.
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
  'work-updates:read-shared',
  'Read Shared Work Updates',
  'teacher',
  'Read only the work updates a teacher explicitly shared with administrators.',
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "schools" AS school
ON CONFLICT ("schoolId", "slug") DO NOTHING;

INSERT INTO "role_permissions" ("roleId", "permissionId", "createdAt")
SELECT role."id", permission."id", CURRENT_TIMESTAMP
FROM "roles" AS role
JOIN "permissions" AS permission
  ON permission."schoolId" = role."schoolId"
 AND permission."slug" = 'work-updates:read-shared'
WHERE role."slug" IN ('principal', 'school-admin')
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
