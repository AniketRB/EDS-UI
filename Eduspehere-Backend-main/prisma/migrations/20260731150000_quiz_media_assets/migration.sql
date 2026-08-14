ALTER TABLE "quiz_questions"
ADD COLUMN "imageAssetId" UUID;

ALTER TABLE "quiz_options"
ADD COLUMN "imageAssetId" UUID;

CREATE INDEX "quiz_questions_imageAssetId_idx"
ON "quiz_questions"("imageAssetId");

CREATE INDEX "quiz_options_imageAssetId_idx"
ON "quiz_options"("imageAssetId");

ALTER TABLE "quiz_questions"
ADD CONSTRAINT "quiz_questions_imageAssetId_fkey"
FOREIGN KEY ("imageAssetId") REFERENCES "media_assets"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "quiz_options"
ADD CONSTRAINT "quiz_options_imageAssetId_fkey"
FOREIGN KEY ("imageAssetId") REFERENCES "media_assets"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
