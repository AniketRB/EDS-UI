import test from "node:test";
import assert from "node:assert/strict";
import { getEligibleRosterClassSections, getRosterClassAvailabilityMessage, parseStudentRosterCsvText } from "../src/pages/Dashboard/Tenant/users/utils/studentRosterImport.utils.js";

test("student roster CSV permits same-name students while keeping identifiers separate", () => {
  const students = parseStudentRosterCsvText(
    "student_name,admission_number,roll_number,class_section_id\n" +
      "Aarav Sharma,ADM-1,1,11111111-1111-4111-8111-111111111111\n" +
      "Aarav Sharma,ADM-2,2,11111111-1111-4111-8111-111111111111\n",
  );
  assert.equal(students.length, 2);
  assert.notEqual(students[0].admissionNo, students[1].admissionNo);
});

test("student roster CSV rejects repeated admission numbers and missing classes", () => {
  assert.throws(
    () =>
      parseStudentRosterCsvText(
        "student_name,admission_number,roll_number,class_section_id\n" +
          "One Student,ADM-1,1,class-a\n" +
          "Two Student,ADM-1,2,class-a\n",
      ),
    /Admission numbers must not repeat/,
  );
  assert.throws(
    () =>
      parseStudentRosterCsvText(
        "student_name,admission_number,roll_number,class_section_id\nOne Student,ADM-1,1,\n",
      ),
    /class section is required/,
  );
});

test("roster class choices include only active classes in the current unlocked year", () => {
  const eligible = { id: "current", isActive: true, academicYear: { isCurrent: true, isLocked: false } };
  const result = getEligibleRosterClassSections({ classSections: [
    eligible,
    { id: "inactive", isActive: false, academicYear: { isCurrent: true, isLocked: false } },
    { id: "old", isActive: true, academicYear: { isCurrent: false, isLocked: false } },
    { id: "locked", isActive: true, academicYear: { isCurrent: true, isLocked: true } },
  ] });
  assert.deepEqual(result, [eligible]);
  assert.match(getRosterClassAvailabilityMessage({ classSections: [] }), /Create at least one class/);
  assert.match(getRosterClassAvailabilityMessage({ classSections: [{ academicYear: { isCurrent: false } }] }), /Mark an academic year as current/);
});
