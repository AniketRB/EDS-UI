import assert from "node:assert/strict";
import test from "node:test";
import {
  buildStaffProfilePayload,
  formatStaffProfileDate,
  formatStaffProfileMetric,
  staffProfileDefaults,
} from "../src/pages/Dashboard/Tenant/staff-profile/utils/staffProfile.utils.js";

test("teacher profile payload is bounded, trimmed, and clears blank optional values", () => {
  const data = {
    user: { kind: "TEACHER", phone: "+91 90000 00000" },
    profile: {
      title: "Teacher",
      experience: "8 years",
      education: "M.Ed.",
      bio: "Profile biography",
    },
  };
  assert.deepEqual(staffProfileDefaults(data), {
    phone: "+91 90000 00000",
    title: "Teacher",
    experience: "8 years",
    education: "M.Ed.",
    bio: "Profile biography",
  });
  assert.deepEqual(
    buildStaffProfilePayload(
      {
        phone: "  ",
        title: " Lead Teacher ",
        experience: " 10 years ",
        education: " M.Ed. ",
        bio: " Student-centred learning. ",
      },
      "TEACHER",
    ),
    {
      phone: null,
      title: "Lead Teacher",
      experience: "10 years",
      education: "M.Ed.",
      bio: "Student-centred learning.",
    },
  );
});

test("administrator profile payload accepts only numeric years and editable biography fields", () => {
  assert.deepEqual(
    buildStaffProfilePayload(
      { phone: "+919876543210", years: "18", bio: " Principal biography " },
      "PRINCIPAL",
    ),
    { phone: "+919876543210", years: 18, bio: "Principal biography" },
  );
  assert.throws(() =>
    buildStaffProfilePayload(
      { phone: "", years: "81", bio: "Outside the bounded range" },
      "SCHOOL_ADMIN",
    ),
  );
});

test("staff profile formatters preserve zero values and handle missing dates", () => {
  assert.equal(formatStaffProfileMetric(0, "%"), "0%");
  assert.equal(formatStaffProfileMetric(null, "%"), "Not available");
  assert.equal(formatStaffProfileDate(null), "Not available");
});
