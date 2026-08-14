-- Growth-cycle operations are a baseline school-management responsibility for
-- both Principals and School Admins. Preserve any explicit user-level denial;
-- this migration changes only the canonical system-role grant.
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
  'growth:manage',
  'Manage Growth Cycles',
  'growth',
  'Create, progress, calculate, and lock protected school Growth cycles.',
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "schools" AS school
ON CONFLICT ("schoolId", "slug") DO NOTHING;

INSERT INTO "role_permissions" ("roleId", "permissionId", "createdAt")
SELECT role."id", permission."id", CURRENT_TIMESTAMP
FROM "roles" AS role
JOIN "permissions" AS permission
  ON permission."schoolId" = role."schoolId"
 AND permission."slug" = 'growth:manage'
WHERE role."slug" IN ('principal', 'school-admin')
  AND role."isSystem" = TRUE
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
