import assert from "node:assert/strict";
import test from "node:test";
import { API_ENDPOINTS } from "../src/utils/api.constants.js";
import {
  DEMO_DATASET_SUMMARY,
  DEMO_DATASET_VERSION,
  DEMO_RESET_CONFIRMATION,
  buildDemoResetPayload,
  getDemoCredentialDeliveryNotice,
  getDemoSchoolFingerprint,
  isDemoSchool,
  projectDemoSchoolResult,
} from "../src/pages/Dashboard/SystemAdmin/Schools/demo/utils/demoSchool.utils.js";

test("demo-school endpoints are isolated from ordinary school provisioning", () => {
  assert.equal(
    API_ENDPOINTS.ONBOARDING.DEMO_SCHOOLS,
    "/onboarding/demo-schools"
  );
  assert.equal(
    API_ENDPOINTS.ONBOARDING.DEMO_SCHOOL_RESET("school/id"),
    "/onboarding/demo-schools/school%2Fid/reset"
  );
  assert.notEqual(
    API_ENDPOINTS.ONBOARDING.DEMO_SCHOOLS,
    API_ENDPOINTS.ONBOARDING.SCHOOLS
  );
});

test("reset visibility requires the first-class boolean demo marker", () => {
  assert.equal(isDemoSchool({ isDemo: true }), true);
  assert.equal(isDemoSchool({ isDemo: false }), false);
  assert.equal(isDemoSchool({ isDemo: "true" }), false);
  assert.equal(isDemoSchool({}), false);
  assert.equal(isDemoSchool(null), false);
});

test("demo request fingerprints bind action, tenant, and dataset version", () => {
  const create = getDemoSchoolFingerprint("create");
  const resetOne = getDemoSchoolFingerprint("reset", "school-1");
  const resetTwo = getDemoSchoolFingerprint("reset", "school-2");

  assert.equal(create, getDemoSchoolFingerprint("create"));
  assert.notEqual(create, resetOne);
  assert.notEqual(resetOne, resetTwo);
  assert.match(create, new RegExp(DEMO_DATASET_VERSION.replaceAll(".", "\\.")));
  assert.deepEqual(buildDemoResetPayload(), {
    confirmation: DEMO_RESET_CONFIRMATION,
  });
});

test("demo results are projected to the fields the UI can safely display", () => {
  const temporaryPassword = "Never-Render-This9!";
  const projected = projectDemoSchoolResult({
    data: {
      school: {
        id: "demo-school-id",
        name: "EduSphere Demo School",
        code: "DEMO-01",
        slug: "edusphere-demo-school",
        status: "TRIAL",
        isDemo: true,
        demoDatasetVersion: DEMO_DATASET_VERSION,
        demoProvisionedAt: "2026-07-12T10:00:00.000Z",
        profile: { privateMarker: true },
      },
      operation: "CREATE",
      datasetVersion: DEMO_DATASET_VERSION,
      dataset: DEMO_DATASET_SUMMARY,
      credentialDelivery: {
        channel: "EMAIL",
        state: "QUEUED",
        recipient: "SYSTEM_ADMIN_EMAIL",
      },
      principalAccount: {
        email: "system.admin@edusphere.local",
        passwordHash: "private-hash",
        temporaryPassword,
      },
      temporaryPassword,
      idempotentReplay: false,
    },
  });

  assert.equal(projected.school.id, "demo-school-id");
  assert.equal(projected.school.isDemo, true);
  assert.deepEqual(projected.dataset, DEMO_DATASET_SUMMARY);
  assert.deepEqual(projected.credentialDelivery, {
    channel: "EMAIL",
    state: "QUEUED",
    recipient: "SYSTEM_ADMIN_EMAIL",
  });
  assert.equal(JSON.stringify(projected).includes(temporaryPassword), false);
  assert.doesNotMatch(
    JSON.stringify(projected),
    /passwordHash|temporaryPassword|"principalAccount":|privateMarker/i
  );
});

test("credential notices are explicit about email delivery without exposing passwords", () => {
  const queued = getDemoCredentialDeliveryNotice({
    operation: "CREATE",
    credentialDelivery: { state: "QUEUED" },
  });
  const pending = getDemoCredentialDeliveryNotice({
    operation: "RESET",
    idempotentReplay: true,
    credentialDelivery: { state: "PENDING" },
  });
  const failed = getDemoCredentialDeliveryNotice({
    operation: "RESET",
    credentialDelivery: { state: "FAILED" },
  });

  assert.equal(queued.variant, "success");
  assert.match(queued.message, /SystemAdmin email/i);
  assert.match(queued.message, /No password is displayed/i);
  assert.equal(pending.variant, "pending");
  assert.match(pending.message, /safely replayed/i);
  assert.equal(failed.variant, "destructive");
  assert.match(failed.message, /No password was exposed/i);
});
