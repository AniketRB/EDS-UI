CREATE TYPE "MediaAssetKind" AS ENUM ('IMAGE', 'DOCUMENT');

ALTER TABLE "media_assets"
  ADD COLUMN "kind" "MediaAssetKind" NOT NULL DEFAULT 'IMAGE',
  ADD COLUMN "originalName" VARCHAR(160),
  ALTER COLUMN "width" DROP NOT NULL,
  ALTER COLUMN "height" DROP NOT NULL;

ALTER TABLE "resources"
  ADD COLUMN "attachmentAssetId" UUID;

ALTER TABLE "homework_submissions"
  ADD COLUMN "attachmentAssetId" UUID;

ALTER TABLE "achievements"
  ADD COLUMN "evidenceAssetId" UUID;

ALTER TABLE "student_publication_consents"
  ADD COLUMN "evidenceAssetId" UUID;

ALTER TABLE "resources"
  ADD CONSTRAINT "resources_attachmentAssetId_fkey"
  FOREIGN KEY ("attachmentAssetId") REFERENCES "media_assets"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "homework_submissions"
  ADD CONSTRAINT "homework_submissions_attachmentAssetId_fkey"
  FOREIGN KEY ("attachmentAssetId") REFERENCES "media_assets"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "achievements"
  ADD CONSTRAINT "achievements_evidenceAssetId_fkey"
  FOREIGN KEY ("evidenceAssetId") REFERENCES "media_assets"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "student_publication_consents"
  ADD CONSTRAINT "student_publication_consents_evidenceAssetId_fkey"
  FOREIGN KEY ("evidenceAssetId") REFERENCES "media_assets"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "resources_attachmentAssetId_idx"
  ON "resources"("attachmentAssetId");
CREATE INDEX "homework_submissions_attachmentAssetId_idx"
  ON "homework_submissions"("attachmentAssetId");
CREATE INDEX "achievements_evidenceAssetId_idx"
  ON "achievements"("evidenceAssetId");
CREATE INDEX "student_publication_consents_evidenceAssetId_idx"
  ON "student_publication_consents"("evidenceAssetId");

UPDATE "permissions"
SET
  "name" = 'Manage Own Media Vault',
  "description" = 'Upload and reuse allowed images and documents from the signed-in user''s own school Media Vault.',
  "updatedAt" = CURRENT_TIMESTAMP
WHERE "slug" = 'media:manage-own';

INSERT INTO "role_permissions" ("roleId", "permissionId", "createdAt")
SELECT role."id", permission."id", CURRENT_TIMESTAMP
FROM "roles" AS role
JOIN "permissions" AS permission
  ON permission."schoolId" = role."schoolId"
 AND permission."slug" = 'media:manage-own'
WHERE role."slug" = 'student'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
