CREATE TABLE "spark_media_assets" (
    "id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "checksum" CHAR(64) NOT NULL,
    "url" TEXT NOT NULL,
    "mimeType" VARCHAR(80) NOT NULL,
    "byteSize" INTEGER NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "spark_media_assets_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "spark_media_library_items" (
    "id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "assetId" UUID NOT NULL,
    "label" VARCHAR(160),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "spark_media_library_items_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "spark_media_assets_schoolId_checksum_key"
ON "spark_media_assets"("schoolId", "checksum");

CREATE INDEX "spark_media_assets_schoolId_createdAt_idx"
ON "spark_media_assets"("schoolId", "createdAt");

CREATE UNIQUE INDEX "spark_media_library_items_userId_assetId_key"
ON "spark_media_library_items"("userId", "assetId");

CREATE INDEX "spark_media_library_items_schoolId_userId_createdAt_idx"
ON "spark_media_library_items"("schoolId", "userId", "createdAt");

ALTER TABLE "spark_media_assets"
ADD CONSTRAINT "spark_media_assets_schoolId_fkey"
FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "spark_media_library_items"
ADD CONSTRAINT "spark_media_library_items_schoolId_fkey"
FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "spark_media_library_items"
ADD CONSTRAINT "spark_media_library_items_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "spark_media_library_items"
ADD CONSTRAINT "spark_media_library_items_assetId_fkey"
FOREIGN KEY ("assetId") REFERENCES "spark_media_assets"("id") ON DELETE CASCADE ON UPDATE CASCADE;
