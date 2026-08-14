-- Give each role assignment its own identity so expired assignments remain
-- immutable history and the same role can be assigned again in a later window.
ALTER TABLE "user_roles" ADD COLUMN "id" UUID;
UPDATE "user_roles" SET "id" = gen_random_uuid();
ALTER TABLE "user_roles" ALTER COLUMN "id" SET NOT NULL;
ALTER TABLE "user_roles" DROP CONSTRAINT "user_roles_pkey";
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_pkey" PRIMARY KEY ("id");

CREATE UNIQUE INDEX "user_roles_userId_roleId_startsAt_key"
ON "user_roles"("userId", "roleId", "startsAt");

CREATE INDEX "user_roles_userId_startsAt_endsAt_idx"
ON "user_roles"("userId", "startsAt", "endsAt");

CREATE INDEX "user_roles_roleId_startsAt_endsAt_idx"
ON "user_roles"("roleId", "startsAt", "endsAt");
