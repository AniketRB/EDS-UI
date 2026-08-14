import test from 'node:test';
import assert from 'node:assert/strict';
import { digestRefreshToken, refreshTokenMatches } from '@/domain/identity/refreshToken.js';

test('refresh token digest includes bytes beyond bcrypt legacy truncation boundary', () => {
  const sharedPrefix = 'x'.repeat(100);
  const first = `${sharedPrefix}-first`;
  const second = `${sharedPrefix}-second`;

  assert.notEqual(digestRefreshToken(first), digestRefreshToken(second));
  assert.equal(refreshTokenMatches(first, digestRefreshToken(first)), true);
  assert.equal(refreshTokenMatches(second, digestRefreshToken(first)), false);
});

test('refresh token comparison rejects empty and malformed stored values', () => {
  assert.equal(refreshTokenMatches('', digestRefreshToken('token')), false);
  assert.equal(refreshTokenMatches('token', ''), false);
  assert.equal(refreshTokenMatches('token', 'not-a-hex-digest'), false);
});
