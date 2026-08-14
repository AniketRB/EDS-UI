import assert from 'node:assert/strict';
import test from 'node:test';
import { requireSchoolFeature } from '@/middlewares/feature.middleware.js';

const schoolId = '2cf07060-2bd4-4d1f-bc8a-a6410a9316fe';

const responseRecorder = () => {
  const result = { statusCode: null, body: null };
  return {
    result,
    response: {
      status(statusCode) {
        result.statusCode = statusCode;
        return this;
      },
      json(body) {
        result.body = body;
        return body;
      },
    },
  };
};

test('school feature middleware admits only an explicitly enabled tenant flag', async () => {
  const calls = [];
  const client = {
    featureFlag: {
      findUnique: async (query) => {
        calls.push(query);
        return { enabled: true };
      },
    },
  };
  let nextCalls = 0;
  const { response, result } = responseRecorder();

  await requireSchoolFeature('quiz.enabled', 'Quiz', { client })(
    { user: { schoolId } },
    response,
    () => {
      nextCalls += 1;
    },
  );

  assert.equal(nextCalls, 1);
  assert.equal(result.statusCode, null);
  assert.deepEqual(calls[0].where, {
    schoolId_key: { schoolId, key: 'quiz.enabled' },
  });
});

test('school feature middleware fails closed for absent, disabled, and failed lookups', async () => {
  for (const outcome of [null, { enabled: false }, new Error('database unavailable')]) {
    const client = {
      featureFlag: {
        findUnique: async () => {
          if (outcome instanceof Error) throw outcome;
          return outcome;
        },
      },
    };
    let nextCalls = 0;
    const { response, result } = responseRecorder();

    await requireSchoolFeature('quiz.enabled', 'Quiz', { client })(
      { user: { schoolId } },
      response,
      () => {
        nextCalls += 1;
      },
    );

    assert.equal(nextCalls, 0);
    assert.equal(result.statusCode, outcome instanceof Error ? 500 : 404);
    assert.equal(result.body.success, false);
  }
});
