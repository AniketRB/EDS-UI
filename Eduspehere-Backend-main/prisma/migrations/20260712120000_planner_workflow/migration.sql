ALTER TABLE "planner_events"
ADD COLUMN "idempotencyKey" VARCHAR(160),
ADD COLUMN "requestHash" VARCHAR(64);

CREATE UNIQUE INDEX "planner_events_schoolId_teacherUserId_idempotencyKey_key"
ON "planner_events" ("schoolId", "teacherUserId", "idempotencyKey");

-- Existing tenants receive the teacher planner capability. New tenants receive
-- the same permission from the onboarding defaults.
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
  'planner:manage',
  'Manage Own Planner',
  'communications',
  'Schedule and view mapping-scoped teacher planner events.',
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "schools" AS school
ON CONFLICT ("schoolId", "slug") DO NOTHING;

INSERT INTO "role_permissions" ("roleId", "permissionId", "createdAt")
SELECT role."id", permission."id", CURRENT_TIMESTAMP
FROM "roles" AS role
JOIN "permissions" AS permission
  ON permission."schoolId" = role."schoolId"
 AND permission."slug" = 'planner:manage'
WHERE role."slug" = 'teacher'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
