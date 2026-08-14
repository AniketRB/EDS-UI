-- Existing schools receive separate permissions for reviewing a teacher's own
-- sent notices and for school-wide administrative oversight.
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
  permission_definition."slug",
  permission_definition."name",
  'communications',
  permission_definition."description",
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "schools" AS school
CROSS JOIN (
  VALUES
    (
      'notifications:sent:read-own',
      'View Own Sent Notices',
      'Review only notices sent by the authenticated teacher.'
    ),
    (
      'notifications:sent:read-school',
      'View School Sent Notices',
      'Review notices sent by teachers within the authenticated school.'
    )
) AS permission_definition("slug", "name", "description")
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
WHERE
  role."isSystem" = TRUE
  AND (
    (role."slug" = 'teacher' AND permission."slug" = 'notifications:sent:read-own')
    OR (
      role."slug" IN ('principal', 'school-admin')
      AND permission."slug" = 'notifications:sent:read-school'
    )
  )
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
