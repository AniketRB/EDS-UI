import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateStudentCode,
  generateStudentTemporaryPassphrase,
  generateStudentUsernameCandidate,
  normalizeUsername,
} from '@/domain/identity/studentCredentials.js';

test('student usernames are school-scoped, readable, and normalization-stable', () => {
  const username = generateStudentUsernameCandidate('rkv school');
  assert.match(username, /^RKVS-[A-Z]{3,4}-\d{4}$/);
  assert.ok(username.length <= 14);
  assert.equal(normalizeUsername(`  ${username} `), username.toLowerCase());
});

test('temporary student passwords are pronounceable and exactly 8 characters', () => {
  const password = generateStudentTemporaryPassphrase();
  assert.match(password, /^[A-Z][a-z]{5}\d{2}$/);
  assert.equal(password.length, 8);
});

test('student codes do not depend on names, classes, or roll numbers', () => {
  assert.match(generateStudentCode('DPS'), /^DPS-[A-F0-9]{8}$/);
});
