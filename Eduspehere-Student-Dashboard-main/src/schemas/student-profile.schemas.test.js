import assert from "node:assert/strict";
import test from "node:test";
import { buildOwnStudentProfileEditBody } from "./student-profile.schemas.js";

test("student profile editing sends only aspiration and normalized interests", () => {
  assert.deepEqual(
    buildOwnStudentProfileEditBody({
      aspiration: "  Design inclusive spaces  ",
      interestsText: " Robotics, music ",
    }),
    {
      profile: {
        aspiration: "Design inclusive spaces",
        interests: ["Robotics", "music"],
      },
    },
  );
  assert.throws(() =>
    buildOwnStudentProfileEditBody({
      aspiration: "Learn",
      interestsText: "Music, music",
    }),
  );
});

test("student profile setup sends bounded personal and guardian details", () => {
  assert.deepEqual(
    buildOwnStudentProfileEditBody({
      phone: " +91 9876543210 ",
      gender: "NOT_DISCLOSED",
      dateOfBirth: "2012-08-08",
      guardianName: " Parent Name ",
      guardianPhone: " +91 9876543211 ",
      aspiration: "Build accessible technology",
      interestsText: "Robotics, music",
    }),
    {
      profile: {
        phone: "+91 9876543210",
        gender: "NOT_DISCLOSED",
        dateOfBirth: "2012-08-08",
        guardianName: "Parent Name",
        guardianPhone: "+91 9876543211",
        aspiration: "Build accessible technology",
        interests: ["Robotics", "music"],
      },
    },
  );
});
