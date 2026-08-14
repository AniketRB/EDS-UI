import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveEchoMinimumParticipationGrade } from '@/services/v1/echo.service.js';

const clientWith = ({ school, platform }) => ({
  configValue: {
    findMany: async () => [
      ...(school === undefined
        ? []
        : [{ key: 'echo.participation.minimumGrade', value: school, schoolId: 'school-id' }]),
      ...(platform === undefined
        ? []
        : [{ key: 'echo.participation.minimumGrade', value: platform, schoolId: null }]),
    ],
  },
});

test('Echo minimum grade resolves school override before platform and code default', async () => {
  assert.equal(
    await resolveEchoMinimumParticipationGrade(
      clientWith({ school: 8, platform: 10 }),
      'school-id',
    ),
    8,
  );
  assert.equal(
    await resolveEchoMinimumParticipationGrade(
      clientWith({ school: undefined, platform: 10 }),
      'school-id',
    ),
    10,
  );
  assert.equal(
    await resolveEchoMinimumParticipationGrade(
      clientWith({ school: undefined, platform: undefined }),
      'school-id',
    ),
    9,
  );
});

test('Echo minimum grade fails closed for invalid persisted configuration', async () => {
  await assert.rejects(
    () =>
      resolveEchoMinimumParticipationGrade(
        clientWith({ school: 13, platform: undefined }),
        'school-id',
      ),
    /Invalid Echo config/,
  );
});
