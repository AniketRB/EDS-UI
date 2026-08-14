import assert from "node:assert/strict";
import test from "node:test";
import { PERMISSIONS } from "../src/utils/permissions.constants.js";
import {
  buildTenantSentNoticeSearchParams,
  getTenantSentNoticeAccess,
} from "../src/pages/Dashboard/Tenant/notifications/utils/tenantSentNotices.utils.js";

test("sent notice access is constrained by both permission and user kind", () => {
  assert.deepEqual(
    getTenantSentNoticeAccess({
      user: { kind: "TEACHER" },
      permissions: [PERMISSIONS.VIEW_OWN_SENT_TENANT_NOTIFICATIONS],
    }),
    { canView: true, scope: "OWN", label: "Sent by me" },
  );
  assert.deepEqual(
    getTenantSentNoticeAccess({
      user: { kind: "PRINCIPAL" },
      permissions: [PERMISSIONS.VIEW_SCHOOL_SENT_TENANT_NOTIFICATIONS],
    }),
    { canView: true, scope: "SCHOOL", label: "School sent notices" },
  );
  assert.equal(
    getTenantSentNoticeAccess({
      user: { kind: "TEACHER" },
      permissions: [PERMISSIONS.VIEW_SCHOOL_SENT_TENANT_NOTIFICATIONS],
    }).canView,
    false,
  );
  assert.equal(
    getTenantSentNoticeAccess({
      user: { kind: "SCHOOL_ADMIN" },
      permissions: [PERMISSIONS.VIEW_OWN_SENT_TENANT_NOTIFICATIONS],
    }).canView,
    false,
  );
});

test("sent notice query includes only supported normalized filters", () => {
  assert.equal(
    buildTenantSentNoticeSearchParams({
      page: 2,
      limit: 20,
      urgent: "true",
      search: "  science update  ",
    }),
    "page=2&limit=20&urgent=true&search=science+update",
  );
  assert.equal(
    buildTenantSentNoticeSearchParams({
      page: 1,
      limit: 20,
      urgent: "ALL",
      search: " ",
    }),
    "page=1&limit=20",
  );
});
