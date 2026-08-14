import assert from "node:assert/strict";
import test from "node:test";

import {
  forcedPasswordChangeFormSchema,
  toChangePasswordRequest,
} from "./auth.schemas.js";

const validPasswordChange = {
  currentPassword: "Temporary1!Password",
  newPassword: "Permanent2@Password",
  confirmPassword: "Permanent2@Password",
};

test("accepts a strict strong password-change form", () => {
  assert.deepEqual(
    forcedPasswordChangeFormSchema.parse(validPasswordChange),
    validPasswordChange
  );
});

test("requires an 8-256 character password without composition traps", () => {
  const invalidPasswords = [
    "short7!",
    `${"A".repeat(257)}a1!`,
  ];

  invalidPasswords.forEach((newPassword) => {
    const result = forcedPasswordChangeFormSchema.safeParse({
      ...validPasswordChange,
      newPassword,
      confirmPassword: newPassword,
    });
    assert.equal(result.success, false, newPassword);
  });

  assert.equal(
    forcedPasswordChangeFormSchema.safeParse({
      ...validPasswordChange,
      newPassword: "Mango123",
      confirmPassword: "Mango123",
    }).success,
    true,
  );
});

test("requires a distinct new password and matching confirmation", () => {
  const samePassword = forcedPasswordChangeFormSchema.safeParse({
    ...validPasswordChange,
    newPassword: validPasswordChange.currentPassword,
    confirmPassword: validPasswordChange.currentPassword,
  });
  assert.equal(samePassword.success, false);
  assert.equal(
    samePassword.error.issues.some(
      (issue) => issue.path[0] === "newPassword"
    ),
    true
  );

  const mismatch = forcedPasswordChangeFormSchema.safeParse({
    ...validPasswordChange,
    confirmPassword: "Different3#Password",
  });
  assert.equal(mismatch.success, false);
  assert.equal(
    mismatch.error.issues.some(
      (issue) => issue.path[0] === "confirmPassword"
    ),
    true
  );
});

test("rejects unexpected request fields", () => {
  assert.equal(
    forcedPasswordChangeFormSchema.safeParse({
      ...validPasswordChange,
      refreshToken: "never-accepted",
    }).success,
    false
  );
});

test("builds the exact backend request without confirmation data", () => {
  assert.deepEqual(toChangePasswordRequest(validPasswordChange), {
    currentPassword: validPasswordChange.currentPassword,
    newPassword: validPasswordChange.newPassword,
  });
});
