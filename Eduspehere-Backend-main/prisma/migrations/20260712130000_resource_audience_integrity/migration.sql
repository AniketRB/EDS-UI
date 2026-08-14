ALTER TABLE "resource_audiences"
ADD CONSTRAINT "resource_audiences_studentId_fkey"
FOREIGN KEY ("studentId") REFERENCES "student_profiles"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "resource_audiences"
ADD CONSTRAINT "resource_audiences_classSectionId_fkey"
FOREIGN KEY ("classSectionId") REFERENCES "class_sections"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

CREATE UNIQUE INDEX "resource_audiences_resourceId_studentId_key"
ON "resource_audiences" ("resourceId", "studentId");

CREATE UNIQUE INDEX "resource_audiences_resourceId_classSectionId_key"
ON "resource_audiences" ("resourceId", "classSectionId");
