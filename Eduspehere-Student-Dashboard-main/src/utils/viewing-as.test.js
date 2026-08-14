import assert from "node:assert/strict";
import test from "node:test";
import {
  VIEWING_AS_EXPIRY_STORAGE_KEY,
  VIEWING_AS_HEADER,
  VIEWING_AS_SESSION_STORAGE_KEY,
  ViewingAsReadOnlyError,
  ViewingAsSessionError,
  applyViewingAsRequest,
  captureViewingAsEntry,
  clearViewingAsSession,
  getSafeSchoolAppUrl,
  getViewingAsRequestPolicy,
  handleViewingAsResponseError,
  readViewingAsSession,
  storeViewingAsSession,
  validateViewingAsResponse,
} from "./viewing-as.js";

const SESSION_ID = "11111111-2222-4333-8444-555555555555";
const NOW = Date.parse("2026-07-12T10:00:00.000Z");
const EXPIRY = "2026-07-12T10:30:00.000Z";

const memoryStorage = (initial = {}) => {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
    snapshot: () => Object.fromEntries(values),
  };
};

test("captures a one-time Viewing As session and scrubs only that URL parameter", () => {
  const storage = memoryStorage();
  let replacement = null;
  const state = captureViewingAsEntry({
    href: `https://students.example/dashboard/home?tab=growth&viewingAsSession=${SESSION_ID}#progress`,
    storage,
    replaceUrl: (url) => {
      replacement = url;
    },
    now: NOW,
  });

  assert.deepEqual(state, {
    status: "active",
    sessionId: SESSION_ID,
    expiresAt: null,
  });
  assert.equal(replacement, "/dashboard/home?tab=growth#progress");
  assert.equal(storage.getItem(VIEWING_AS_SESSION_STORAGE_KEY), SESSION_ID);
  assert.equal(storage.getItem(VIEWING_AS_EXPIRY_STORAGE_KEY), null);
});

test("invalid or duplicated Viewing As parameters are scrubbed and fail closed", () => {
  for (const query of [
    "viewingAsSession=not-a-uuid",
    `viewingAsSession=${SESSION_ID}&viewingAsSession=${SESSION_ID}`,
  ]) {
    const storage = memoryStorage({
      [VIEWING_AS_SESSION_STORAGE_KEY]: SESSION_ID,
      [VIEWING_AS_EXPIRY_STORAGE_KEY]: EXPIRY,
    });
    let replacement = null;
    const state = captureViewingAsEntry({
      href: `https://students.example/dashboard?keep=1&${query}`,
      storage,
      replaceUrl: (url) => {
        replacement = url;
      },
      now: NOW,
    });

    assert.equal(state.status, "invalid");
    assert.equal(replacement, "/dashboard?keep=1");
    assert.equal(storage.getItem(VIEWING_AS_SESSION_STORAGE_KEY), null);
    assert.equal(storage.getItem(VIEWING_AS_EXPIRY_STORAGE_KEY), null);
  }
});

test("a preview fails closed when tab storage cannot retain the session", () => {
  const blockedStorage = {
    getItem: () => null,
    setItem: () => undefined,
    removeItem: () => undefined,
  };
  let replacement = null;
  const state = captureViewingAsEntry({
    href: `https://students.example/dashboard?viewingAsSession=${SESSION_ID}`,
    storage: blockedStorage,
    replaceUrl: (url) => {
      replacement = url;
    },
    now: NOW,
  });

  assert.equal(replacement, "/dashboard");
  assert.equal(state.status, "invalid");
});

test("Viewing As state is tab-scoped and expired state is removed", () => {
  const storage = memoryStorage();
  assert.equal(storeViewingAsSession(SESSION_ID, storage), true);
  storage.setItem(VIEWING_AS_EXPIRY_STORAGE_KEY, EXPIRY);
  assert.deepEqual(readViewingAsSession(storage, NOW), {
    sessionId: SESSION_ID,
    expiresAt: EXPIRY,
  });

  assert.equal(
    readViewingAsSession(storage, Date.parse(EXPIRY)),
    null,
  );
  assert.deepEqual(storage.snapshot(), {});
});

test("an expired stored preview enters fail-closed recovery instead of normal auth", () => {
  const storage = memoryStorage({
    [VIEWING_AS_SESSION_STORAGE_KEY]: SESSION_ID,
    [VIEWING_AS_EXPIRY_STORAGE_KEY]: "2026-07-12T09:59:59.000Z",
  });
  const state = captureViewingAsEntry({
    href: "https://students.example/dashboard/home",
    storage,
    now: NOW,
  });

  assert.equal(state.status, "invalid");
  assert.equal(state.reason, "expired");
  assert.equal(state.sessionId, SESSION_ID);
  assert.deepEqual(storage.snapshot(), {});
});

test("GET and HEAD receive the preview header without a stale bearer token", () => {
  const storage = memoryStorage();
  storeViewingAsSession(SESSION_ID, storage);

  for (const method of ["get", "HEAD"]) {
    const config = applyViewingAsRequest(
      {
        method,
        headers: {
          Authorization: "Bearer stale-student-token",
          "X-Viewing-As-Session": "attacker-value",
        },
      },
      storage,
      NOW,
    );
    assert.equal(config.headers[VIEWING_AS_HEADER], SESSION_ID);
    assert.equal(config.headers.Authorization, undefined);
    assert.equal(config._viewingAsSessionId, SESSION_ID);
  }
});

test("all mutation methods are locally excluded and never receive the preview header", () => {
  const storage = memoryStorage();
  storeViewingAsSession(SESSION_ID, storage);

  for (const method of ["POST", "PUT", "PATCH", "DELETE", "OPTIONS"]) {
    assert.deepEqual(getViewingAsRequestPolicy({ method, storage, now: NOW }), {
      mode: "blocked",
      method,
      sessionId: SESSION_ID,
    });
    const request = {
      method,
      headers: { [VIEWING_AS_HEADER]: "attacker-value" },
    };
    assert.throws(
      () => applyViewingAsRequest(request, storage, NOW),
      ViewingAsReadOnlyError,
    );
    assert.equal(request.headers[VIEWING_AS_HEADER], undefined);
  }
});

test("an in-memory preview latch fails closed if tab storage disappears", () => {
  const storage = memoryStorage();
  assert.throws(
    () =>
      applyViewingAsRequest(
        { method: "GET", headers: {} },
        storage,
        NOW,
        true,
      ),
    ViewingAsSessionError,
  );
  assert.throws(
    () =>
      applyViewingAsRequest(
        { method: "POST", headers: {} },
        storage,
        NOW,
        true,
      ),
    ViewingAsSessionError,
  );
});

test("a preview response must prove read-only mode and a future server expiry", () => {
  const storage = memoryStorage();
  storeViewingAsSession(SESSION_ID, storage);
  const response = {
    config: { _viewingAsSessionId: SESSION_ID },
    headers: {
      "x-viewing-as-mode": "read-only",
      "x-viewing-as-expires-at": EXPIRY,
    },
  };

  assert.deepEqual(validateViewingAsResponse(response, storage, NOW), {
    sessionId: SESSION_ID,
    expiresAt: EXPIRY,
    mode: "read-only",
  });
  assert.equal(storage.getItem(VIEWING_AS_EXPIRY_STORAGE_KEY), EXPIRY);

  assert.throws(
    () =>
      validateViewingAsResponse(
        {
          ...response,
          headers: { "x-viewing-as-mode": "read-only" },
        },
        storage,
        NOW,
      ),
    ViewingAsSessionError,
  );
  assert.deepEqual(storage.snapshot(), {});
});

test("a stale in-flight response cannot restore a cleared preview session", () => {
  const storage = memoryStorage();
  storeViewingAsSession(SESSION_ID, storage);
  const response = {
    config: { _viewingAsSessionId: SESSION_ID },
    headers: {
      "X-Viewing-As-Mode": "read-only",
      "X-Viewing-As-Expires-At": EXPIRY,
    },
  };
  clearViewingAsSession(storage);

  assert.throws(
    () => validateViewingAsResponse(response, storage, NOW),
    ViewingAsSessionError,
  );
  assert.deepEqual(storage.snapshot(), {});
});

test("an ended or unauthorized preview response clears the tab session without normal auth recovery", () => {
  const storage = memoryStorage();
  storeViewingAsSession(SESSION_ID, storage);
  const handled = handleViewingAsResponseError(
    {
      config: { _viewingAsSessionId: SESSION_ID },
      response: {
        status: 403,
        data: { message: "Viewing As session is unavailable" },
      },
    },
    storage,
  );

  assert.equal(handled, true);
  assert.deepEqual(storage.snapshot(), {});
});

test("cleanup is idempotent and school return URLs reject unsafe schemes or credentials", () => {
  const storage = memoryStorage({
    [VIEWING_AS_SESSION_STORAGE_KEY]: SESSION_ID,
    [VIEWING_AS_EXPIRY_STORAGE_KEY]: EXPIRY,
  });
  clearViewingAsSession(storage);
  clearViewingAsSession(storage);
  assert.deepEqual(storage.snapshot(), {});
  assert.equal(
    getSafeSchoolAppUrl("https://school.example/support", "production"),
    "https://school.example/support",
  );
  assert.equal(
    getSafeSchoolAppUrl("javascript:alert(1)", "production"),
    "https://users.bitedu.co.in/",
  );
  assert.equal(
    getSafeSchoolAppUrl("https://name:secret@school.example", "production"),
    "https://users.bitedu.co.in/",
  );
});
