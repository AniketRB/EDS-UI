-- Relationship-scoped authority depends on there being one unambiguous primary
-- class teacher, one primary teacher per class subject, and one current
-- enrolment per student. Partial unique indexes make concurrent writes obey the
-- same invariants as the application services.
CREATE UNIQUE INDEX "teacher_assignments_one_primary_class_teacher_idx"
ON "teacher_assignments" ("classSectionId")
WHERE "role" = 'CLASS_TEACHER' AND "isPrimary" = true;

CREATE UNIQUE INDEX "subject_teacher_mappings_one_primary_idx"
ON "subject_teacher_mappings" ("classSubjectId")
WHERE "isPrimary" = true;

CREATE UNIQUE INDEX "student_enrollments_one_current_idx"
ON "student_enrollments" ("studentId")
WHERE "isCurrent" = true;
