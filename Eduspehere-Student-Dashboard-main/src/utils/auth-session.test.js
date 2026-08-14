import assert from "node:assert/strict";
import test from "node:test";

import {
  AUTH_SESSION_STORAGE_KEY,
  clearAuthSessionStorage,
  isStudentSession,
  normalizeAuthResponse,
  normalizeViewingAsAuthResponse,
  persistAuthSession,
  readAuthSession,
  requiresPasswordChange,
} from "./auth-session.js";

class MemoryStorage {
  #values = new Map();

  getItem(key) {
    return this.#values.has(key) ? this.#values.get(key) : null;
  }

  setItem(key, value) {
    this.#values.set(key, String(value));
  }

  removeItem(key) {
    this.#values.delete(key);
  }
}

const studentResponse = {
  success: true,
  data: {
    accessToken: "access.jwt.token",
    refreshToken: "must-never-be-stored",
    payload: {
      id: "student-id",
      userId: "student-id",
      sessionId: "session-id",
      schoolId: "school-id",
      email: "student@example.com",
      userFullName: "Student One",
      kind: "STUDENT",
      mustChangePassword: true,
      roles: ["student"],
      permissions: ["profile:read", "profile:read"],
      rank: 1,
    },
    user: {
      id: "student-id",
      schoolId: "school-id",
      kind: "STUDENT",
      fullName: "Student One",
      email: "student@example.com",
      phone: "+911234567890",
      avatarUrl: "https://cdn.example.com/student.png",
      passwordHash: "must-never-be-stored",
      metadata: { private: true },
      rank: 1,
      school: {
        id: "school-id",
        name: "Sunrise Public School",
        slug: "sunrise-public-school",
        code: "SCH-001",
        status: "ACTIVE",
        contactEmail: "private@school.example",
      },
      studentProfile: {
        currentGrowthScore: 4.8,
      },
    },
  },
};

test("normalizes the backend auth response to a minimal student session", () => {
  const session = normalizeAuthResponse(studentResponse);

  assert.equal(session.accessToken, "access.jwt.token");
  assert.equal(session.payload.kind, "STUDENT");
  assert.equal(session.payload.sessionId, "session-id");
  assert.deepEqual(session.payload.permissions, ["profile:read"]);
  assert.equal(session.user.student_full_name, "Student One");
  assert.equal(session.user.student_email, "student@example.com");
  assert.equal(session.user.school.slug, "sunrise-public-school");
  assert.equal(isStudentSession(session), true);
  assert.equal(requiresPasswordChange(session), true);

  const serialized = JSON.stringify(session);
  assert.doesNotMatch(serialized, /refreshToken|must-never-be-stored/);
  assert.doesNotMatch(serialized, /passwordHash|currentGrowthScore|rank/);
  assert.doesNotMatch(serialized, /private@school\.example/);
});

test("does not treat a different identity kind as a student session", () => {
  const session = normalizeAuthResponse({
    ...studentResponse,
    data: {
      ...studentResponse.data,
      payload: { ...studentResponse.data.payload, kind: "SCHOOL_ADMIN" },
      user: { ...studentResponse.data.user, kind: "SCHOOL_ADMIN" },
    },
  });

  assert.equal(isStudentSession(session), false);
});

test("normalizes /auth/me preview identity without creating or persisting a token", () => {
  const session = normalizeViewingAsAuthResponse({
    success: true,
    data: {
      id: "preview-student-id",
      schoolId: "school-id",
      kind: "STUDENT",
      fullName: "Preview Student",
      email: "preview@example.com",
      mustChangePassword: false,
      roles: [{ role: { slug: "student" } }],
      permissions: ["profile:read", "profile:read"],
      passwordHash: "must-never-survive",
    },
  });

  assert.equal(session.accessToken, null);
  assert.equal(session.payload.userId, "preview-student-id");
  assert.deepEqual(session.payload.roles, ["student"]);
  assert.deepEqual(session.payload.permissions, ["profile:read"]);
  assert.equal(session.user.fullName, "Preview Student");
  assert.equal(isStudentSession(session), true);
  assert.doesNotMatch(JSON.stringify(session), /passwordHash|must-never-survive/);
});

test("does not admit a tenantless student identity", () => {
  const session = normalizeAuthResponse({
    ...studentResponse,
    data: {
      ...studentResponse.data,
      payload: { ...studentResponse.data.payload, schoolId: null },
      user: { ...studentResponse.data.user, schoolId: null },
    },
  });

  assert.equal(isStudentSession(session), false);
});

test("persists only the normalized session and clears legacy token keys", () => {
  const localStorage = new MemoryStorage();
  const sessionStorage = new MemoryStorage();
  localStorage.setItem("refreshToken", "legacy-refresh");
  localStorage.setItem("accessToken", "legacy-access");
  localStorage.setItem("user", "legacy-user");
  sessionStorage.setItem("refreshToken", "legacy-session-refresh");

  const session = normalizeAuthResponse(studentResponse);
  persistAuthSession(session, sessionStorage, localStorage);

  assert.equal(localStorage.getItem("refreshToken"), null);
  assert.equal(localStorage.getItem("accessToken"), null);
  assert.equal(localStorage.getItem("user"), null);
  assert.equal(sessionStorage.getItem("refreshToken"), null);

  const stored = sessionStorage.getItem(AUTH_SESSION_STORAGE_KEY);
  assert.ok(stored);
  assert.doesNotMatch(stored, /refreshToken|must-never-be-stored/);
  assert.equal(readAuthSession(sessionStorage, localStorage).payload.kind, "STUDENT");

  clearAuthSessionStorage(sessionStorage, localStorage);
  assert.equal(sessionStorage.getItem(AUTH_SESSION_STORAGE_KEY), null);
});

test("rejects incomplete authentication responses", () => {
  assert.throws(
    () =>
      normalizeAuthResponse({
        success: true,
        data: { payload: studentResponse.data.payload },
      }),
    /access token/i
  );
});

test("keeps authentication usable in memory when browser storage is blocked", () => {
  const blockedStorage = {
    getItem() {
      throw new Error("blocked");
    },
    setItem() {
      throw new Error("blocked");
    },
    removeItem() {
      throw new Error("blocked");
    },
  };
  const session = normalizeAuthResponse(studentResponse);

  assert.doesNotThrow(() =>
    persistAuthSession(session, blockedStorage, blockedStorage)
  );
  assert.equal(readAuthSession(blockedStorage, blockedStorage), null);
  assert.doesNotThrow(() =>
    clearAuthSessionStorage(blockedStorage, blockedStorage)
  );
});
