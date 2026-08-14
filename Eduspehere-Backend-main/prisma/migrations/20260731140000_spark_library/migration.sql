CREATE TYPE "SparkLibraryItemType" AS ENUM ('TEXT', 'MCQ');
CREATE TYPE "SparkLibraryItemStatus" AS ENUM ('DRAFT', 'READY', 'RETIRED');
CREATE TYPE "SparkLibraryItemSource" AS ENUM ('MANUAL', 'IMPORT', 'AI');

CREATE TABLE "spark_library_items" (
    "id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "createdByUserId" UUID,
    "type" "SparkLibraryItemType" NOT NULL,
    "promptText" TEXT NOT NULL,
    "options" JSONB NOT NULL DEFAULT '[]',
    "category" VARCHAR(80),
    "gradeBand" VARCHAR(80),
    "notes" TEXT,
    "status" "SparkLibraryItemStatus" NOT NULL DEFAULT 'DRAFT',
    "source" "SparkLibraryItemSource" NOT NULL,
    "normalizedHash" CHAR(64) NOT NULL,
    "metadata" JSONB,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "spark_library_items_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "spark_prompts" ADD COLUMN "libraryItemId" UUID;

CREATE UNIQUE INDEX "spark_library_items_schoolId_normalizedHash_key"
ON "spark_library_items"("schoolId", "normalizedHash");

CREATE INDEX "spark_library_items_schoolId_status_type_createdAt_idx"
ON "spark_library_items"("schoolId", "status", "type", "createdAt");

CREATE INDEX "spark_prompts_libraryItemId_promptDate_idx"
ON "spark_prompts"("libraryItemId", "promptDate");

ALTER TABLE "spark_library_items"
ADD CONSTRAINT "spark_library_items_schoolId_fkey"
FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "spark_library_items"
ADD CONSTRAINT "spark_library_items_createdByUserId_fkey"
FOREIGN KEY ("createdByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "spark_prompts"
ADD CONSTRAINT "spark_prompts_libraryItemId_fkey"
FOREIGN KEY ("libraryItemId") REFERENCES "spark_library_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;
