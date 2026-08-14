-- Features backed by academic composite data must not remain enabled when that
-- composite data does not exist. ConfigurationService enforces the same rules
-- for all future updates.

UPDATE "feature_flags" feature
SET "enabled" = FALSE
WHERE feature."key" IN (
  'growth.enabled',
  'spark.enabled',
  'spark.perClass',
  'classWall.enabled'
)
AND feature."enabled" = TRUE
AND NOT EXISTS (
  SELECT 1
  FROM "class_sections" class_section
  INNER JOIN "academic_years" academic_year
    ON academic_year."id" = class_section."academicYearId"
  INNER JOIN "grade_levels" grade_level
    ON grade_level."id" = class_section."gradeLevelId"
  INNER JOIN "sections" section
    ON section."id" = class_section."sectionId"
  WHERE class_section."schoolId" = feature."schoolId"
    AND class_section."isActive" = TRUE
    AND academic_year."isCurrent" = TRUE
    AND grade_level."isActive" = TRUE
    AND section."isActive" = TRUE
);

UPDATE "feature_flags" feature
SET "enabled" = FALSE
WHERE feature."key" = 'echo.enabled'
AND feature."enabled" = TRUE
AND NOT EXISTS (
  SELECT 1
  FROM "class_sections" class_section
  INNER JOIN "academic_years" academic_year
    ON academic_year."id" = class_section."academicYearId"
  INNER JOIN "grade_levels" grade_level
    ON grade_level."id" = class_section."gradeLevelId"
  INNER JOIN "sections" section
    ON section."id" = class_section."sectionId"
  WHERE class_section."schoolId" = feature."schoolId"
    AND class_section."isActive" = TRUE
    AND academic_year."isCurrent" = TRUE
    AND grade_level."isActive" = TRUE
    AND section."isActive" = TRUE
    AND grade_level."gradeNumber" >= COALESCE(
      (
        SELECT (config."value" #>> '{}')::INTEGER
        FROM "config_values" config
        WHERE config."schoolId" = feature."schoolId"
          AND config."scope" = 'SCHOOL'
          AND config."key" = 'echo.participation.minimumGrade'
        LIMIT 1
      ),
      9
    )
);

UPDATE "feature_flags" feature
SET "enabled" = FALSE
WHERE feature."key" = 'quiz.enabled'
AND feature."enabled" = TRUE
AND NOT EXISTS (
  SELECT 1
  FROM "class_subjects" class_subject
  INNER JOIN "class_sections" class_section
    ON class_section."id" = class_subject."classSectionId"
  INNER JOIN "academic_years" academic_year
    ON academic_year."id" = class_section."academicYearId"
  INNER JOIN "grade_levels" grade_level
    ON grade_level."id" = class_section."gradeLevelId"
  INNER JOIN "sections" section
    ON section."id" = class_section."sectionId"
  INNER JOIN "subjects" subject
    ON subject."id" = class_subject."subjectId"
  WHERE class_section."schoolId" = feature."schoolId"
    AND class_section."isActive" = TRUE
    AND academic_year."isCurrent" = TRUE
    AND grade_level."isActive" = TRUE
    AND section."isActive" = TRUE
    AND subject."isActive" = TRUE
);

UPDATE "feature_flags" feature
SET "enabled" = FALSE
WHERE feature."key" = 'houseCup.enabled'
AND feature."enabled" = TRUE
AND (
  SELECT COUNT(*)
  FROM "houses" house
  WHERE house."schoolId" = feature."schoolId"
    AND house."isActive" = TRUE
) < 2;

UPDATE "feature_flags" feature
SET "enabled" = FALSE
WHERE feature."key" = 'drop.enabled'
AND feature."enabled" = TRUE
AND NOT EXISTS (
  SELECT 1
  FROM "drop_categories" category
  WHERE category."isActive" = TRUE
    AND (category."schoolId" = feature."schoolId" OR category."schoolId" IS NULL)
);
