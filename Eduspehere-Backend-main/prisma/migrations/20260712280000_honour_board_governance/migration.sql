CREATE TABLE "house_point_entries" (
  "id" UUID NOT NULL,
  "schoolId" UUID NOT NULL,
  "houseId" UUID NOT NULL,
  "actorUserId" UUID NOT NULL,
  "sourceType" VARCHAR(80),
  "sourceId" UUID,
  "points" INTEGER NOT NULL,
  "reason" VARCHAR(500) NOT NULL,
  "idempotencyKey" VARCHAR(160) NOT NULL,
  "requestHash" VARCHAR(64) NOT NULL,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "house_point_entries_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "house_point_entries_positive_points_check" CHECK ("points" > 0),
  CONSTRAINT "house_point_entries_reason_check" CHECK (length(btrim("reason")) BETWEEN 3 AND 500)
);

CREATE UNIQUE INDEX "house_point_entries_actorUserId_idempotencyKey_key"
ON "house_point_entries" ("actorUserId", "idempotencyKey");

CREATE UNIQUE INDEX "house_point_entries_schoolId_sourceType_sourceId_key"
ON "house_point_entries" ("schoolId", "sourceType", "sourceId");

CREATE INDEX "house_point_entries_schoolId_createdAt_idx"
ON "house_point_entries" ("schoolId", "createdAt");

CREATE INDEX "house_point_entries_houseId_createdAt_idx"
ON "house_point_entries" ("houseId", "createdAt");

ALTER TABLE "house_point_entries"
ADD CONSTRAINT "house_point_entries_schoolId_fkey"
FOREIGN KEY ("schoolId") REFERENCES "schools"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "house_point_entries"
ADD CONSTRAINT "house_point_entries_houseId_fkey"
FOREIGN KEY ("houseId") REFERENCES "houses"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "house_point_entries"
ADD CONSTRAINT "house_point_entries_actorUserId_fkey"
FOREIGN KEY ("actorUserId") REFERENCES "users"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "honour_board_entries"
ADD COLUMN "featuredByUserId" UUID,
ADD COLUMN "featureIdempotencyKey" VARCHAR(160),
ADD COLUMN "featureRequestHash" VARCHAR(64),
ADD COLUMN "wallPostId" UUID,
ADD COLUMN "featuredAt" TIMESTAMPTZ(6);

UPDATE "honour_board_entries" AS entry
SET "studentId" = NULL
WHERE entry."studentId" IS NOT NULL
  AND NOT EXISTS (
    SELECT 1
    FROM "student_profiles" AS student
    WHERE student."id" = entry."studentId"
  );

ALTER TABLE "honour_board_entries"
ADD CONSTRAINT "honour_board_entries_studentId_fkey"
FOREIGN KEY ("studentId") REFERENCES "student_profiles"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "honour_board_entries"
ADD CONSTRAINT "honour_board_entries_featuredByUserId_fkey"
FOREIGN KEY ("featuredByUserId") REFERENCES "users"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "honour_board_entries"
ADD CONSTRAINT "honour_board_entries_wallPostId_fkey"
FOREIGN KEY ("wallPostId") REFERENCES "wall_posts"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

CREATE UNIQUE INDEX "honour_board_entries_wallPostId_key"
ON "honour_board_entries" ("wallPostId");

CREATE UNIQUE INDEX "honour_board_entries_featuredByUserId_featureIdempotencyKey_key"
ON "honour_board_entries" ("featuredByUserId", "featureIdempotencyKey");

CREATE UNIQUE INDEX "honour_board_entries_top_growth_leader_once_idx"
ON "honour_board_entries" ("cycleId", "type", "studentId")
WHERE "type" = 'TOP_GROWTH_LEADER'
  AND "cycleId" IS NOT NULL
  AND "studentId" IS NOT NULL;

INSERT INTO "houses" (
  "id",
  "schoolId",
  "name",
  "color",
  "points",
  "isActive",
  "createdAt",
  "updatedAt"
)
SELECT
  gen_random_uuid(),
  school."id",
  defaults."name",
  defaults."color",
  0,
  TRUE,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "schools" AS school
CROSS JOIN (
  VALUES
    ('Phoenix', '#EF4444'),
    ('Titan', '#3B82F6'),
    ('Griffin', '#8B5CF6'),
    ('Pegasus', '#10B981')
) AS defaults("name", "color")
ON CONFLICT ("schoolId", "name") DO NOTHING;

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
  permission."slug",
  permission."name",
  'recognition',
  permission."description",
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "schools" AS school
CROSS JOIN (
  VALUES
    (
      'honour-board:read',
      'View Honour Board',
      'View administrator-only House Cup standings and current-cycle Growth leaders.'
    ),
    (
      'honour-board:manage',
      'Manage Honour Board',
      'Add culture-only House Cup points and deliberately recognize Growth leaders.'
    )
) AS permission("slug", "name", "description")
ON CONFLICT ("schoolId", "slug") DO UPDATE
SET
  "name" = EXCLUDED."name",
  "module" = EXCLUDED."module",
  "description" = EXCLUDED."description",
  "updatedAt" = CURRENT_TIMESTAMP;

INSERT INTO "role_permissions" ("roleId", "permissionId", "createdAt")
SELECT
  role."id",
  permission."id",
  CURRENT_TIMESTAMP
FROM "roles" AS role
JOIN "permissions" AS permission
  ON permission."schoolId" = role."schoolId"
  AND permission."slug" IN ('honour-board:read', 'honour-board:manage')
WHERE role."slug" IN ('principal', 'school-admin')
  AND role."isSystem" = TRUE
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
