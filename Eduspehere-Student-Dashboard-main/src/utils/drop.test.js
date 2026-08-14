import assert from "node:assert/strict";
import test from "node:test";

import {
  buildDropSubmissionTransport,
  getDropDeviceToken,
  normalizeDropCategoriesResponse,
  normalizeDropReceiptListResponse,
  normalizeDropSubmissionResponse,
} from "./drop.js";

const uuid = "2cf07060-2bd4-4d1f-bc8a-a6410a9316fe";

test("normalizes only safe public Drop categories for the routed school", () => {
  const result = normalizeDropCategoriesResponse(
    {
      success: true,
      data: {
        school: { name: "<b>North Star</b>", slug: "north-star", id: "hidden" },
        categories: [
          { slug: "ideas", label: "<i>Ideas</i>", routesTo: ["ADMIN"] },
        ],
        internal: "ignored",
      },
    },
    "north-star"
  );

  assert.deepEqual(result, {
    school: { name: "North Star", slug: "north-star" },
    categories: [{ slug: "ideas", label: "Ideas" }],
  });
  assert.throws(() =>
    normalizeDropCategoriesResponse(
      {
        success: true,
        data: {
          school: { name: "Other", slug: "other-school" },
          categories: [],
        },
      },
      "north-star"
    )
  );
});

test("normalizes submission receipts without trusting echoed text or paths", () => {
  const result = normalizeDropSubmissionResponse(
    {
      success: true,
      data: {
        id: uuid,
        status: "REVIEWING",
        createdAt: "2026-07-12T10:00:00.000Z",
        category: { slug: "ideas", label: "Ideas" },
        receiptPath: "https://attacker.test/redirect",
        text: "must never be retained",
      },
    },
    "north-star"
  );

  assert.equal(result.text, undefined);
  assert.equal(
    result.receiptPath,
    `/drop/north-star/receipts/${uuid}`
  );
});

test("normalizes the addressed receipt feed as plain text only", () => {
  const result = normalizeDropReceiptListResponse({
    success: true,
    data: {
      items: [
        {
          id: uuid,
          status: "ADDRESSED",
          createdAt: "2026-07-12T10:00:00.000Z",
          addressedAt: "2026-07-12T12:00:00.000Z",
          addressedPublicNote: "<script>bad()</script><p>Reviewed safely.</p>",
          category: { slug: "ideas", label: "Ideas" },
          internalNotes: "never expose",
          text: "never expose",
        },
      ],
      pagination: {
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1,
        hasNext: false,
        hasPrevious: false,
      },
    },
  });

  assert.equal(result.items[0].addressedPublicNote, "Reviewed safely.");
  assert.equal(result.items[0].text, undefined);
  assert.equal(result.items[0].internalNotes, undefined);
});

test("keeps one random Drop token per school in session-scoped storage", () => {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  let calls = 0;
  const cryptoRef = {
    randomUUID: () => {
      calls += 1;
      return calls === 1
        ? "11111111-1111-4111-8111-111111111111"
        : "22222222-2222-4222-8222-222222222222";
    },
  };

  const first = getDropDeviceToken("north-star-audit", { storage, cryptoRef });
  const second = getDropDeviceToken("north-star-audit", { storage, cryptoRef });
  const otherSchool = getDropDeviceToken("south-star-audit", {
    storage,
    cryptoRef,
  });

  assert.equal(first, second);
  assert.notEqual(first, otherSchool);
  assert.equal(calls, 2);
});

test("builds a credential-free Drop transport with only its rate-limit header", () => {
  const request = buildDropSubmissionTransport({
    schoolSlug: "north-star",
    body: {
      categorySlug: "ideas",
      text: "A safe anonymous idea for school.",
    },
    deviceToken: "11111111-1111-4111-8111-111111111111",
  });

  assert.equal(request.url, "/public/drop/north-star/submissions");
  assert.deepEqual(request.headers, {
    "X-Drop-Device-Token": "11111111-1111-4111-8111-111111111111",
  });
  assert.equal(request.headers.Authorization, undefined);
});
