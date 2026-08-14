import assert from "node:assert/strict";
import test from "node:test";
import {
  buildTenantBulkInvitationPayload,
  getTenantCsvTemplate,
  parseTenantUsersCsv,
} from "../src/pages/Dashboard/Tenant/users/utils/tenantUserCsv.utils.js";

test("teacher CSV parser handles quoted fields and normalizes invitation rows", () => {
  const parsed = parseTenantUsersCsv(
    'full_name,email,employee_no,title\r\n"Sharma, Asha",ASHA@SCHOOL.EDU, emp-1 ,"Class Teacher"\r\n',
    "TEACHER",
  );
  assert.deepEqual(parsed.users, [
    {
      fullName: "Sharma, Asha",
      email: "asha@school.edu",
      profile: { employeeNo: "EMP-1", title: "Class Teacher" },
    },
  ]);
  assert.deepEqual(buildTenantBulkInvitationPayload(parsed), {
    import: { kind: "TEACHER", users: parsed.users },
  });
});

test("student CSV parser supports optional guardian and identity columns", () => {
  const parsed = parseTenantUsersCsv(
    "full_name,email,admission_no,roll_no,guardian_name,guardian_phone\nStudent One,student@school.edu,ADM-1,R-1,Guardian One,+919999999999\n",
    "STUDENT",
  );
  assert.deepEqual(parsed.users[0].profile, {
    admissionNo: "ADM-1",
    rollNo: "R-1",
    guardianName: "Guardian One",
    guardianPhone: "+919999999999",
  });
  assert.equal(
    getTenantCsvTemplate("STUDENT"),
    "full_name,email,admission_no,roll_no,guardian_name,guardian_phone\n",
  );
});

test("CSV parser rejects unknown headers, malformed rows, empty data, and excess rows", () => {
  assert.throws(
    () =>
      parseTenantUsersCsv(
        "full_name,email,password\nAsha,a@b.com,secret\n",
        "TEACHER",
      ),
    /Unsupported CSV column: password/,
  );
  assert.throws(
    () => parseTenantUsersCsv("full_name,email\n", "TEACHER"),
    /at least one user row/,
  );
  assert.throws(
    () => parseTenantUsersCsv('full_name,email\n"Asha,a@b.com\n', "TEACHER"),
    /unclosed quoted value/,
  );
  const tooMany = [
    "full_name,email",
    ...Array.from(
      { length: 251 },
      (_, index) => `Student ${index},student-${index}@school.edu`,
    ),
  ].join("\n");
  assert.throws(() => parseTenantUsersCsv(tooMany, "STUDENT"), /at most 250/);
});
