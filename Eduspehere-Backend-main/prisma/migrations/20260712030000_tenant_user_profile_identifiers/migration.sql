-- Keep student roll numbers unique inside a school while allowing the same
-- roll number in a different tenant. PostgreSQL permits multiple NULL values.
CREATE UNIQUE INDEX IF NOT EXISTS "student_profiles_schoolId_rollNo_key"
ON "student_profiles"("schoolId", "rollNo");

-- Profile identifiers are case-insensitive inside a tenant. These database
-- guards close the race between the friendly application-level precheck and
-- the profile insert while still allowing the same identifier in two schools.
CREATE UNIQUE INDEX IF NOT EXISTS "teacher_profiles_schoolId_employeeNo_ci_key"
ON "teacher_profiles"("schoolId", lower("employeeNo"))
WHERE "employeeNo" IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "student_profiles_schoolId_admissionNo_ci_key"
ON "student_profiles"("schoolId", lower("admissionNo"))
WHERE "admissionNo" IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "student_profiles_schoolId_rollNo_ci_key"
ON "student_profiles"("schoolId", lower("rollNo"))
WHERE "rollNo" IS NOT NULL;
