import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createRecoveryEmailVerificationTemplate,
  createResetPasswordEmailTemplate,
  createUserWelcomeEmailTemplate,
} from '@/utils/templates/email.template.js';

test('welcome email escapes identity data and describes the forced password-change flow', () => {
  const html = createUserWelcomeEmailTemplate(
    '<img src=x onerror=alert(1)>',
    'person@example.edu',
    '<Temporary-Password1!>',
  );
  assert.doesNotMatch(html, /<img src=x/i);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.match(html, /&lt;Temporary-Password1!&gt;/);
  assert.match(html, /require you to replace it/i);
  assert.doesNotMatch(html, /BIT-Connect|bitedu\.co\.in|Forgot Password/i);
});

test('reset template rejects non-web action URLs', () => {
  const html = createResetPasswordEmailTemplate('Student', 'javascript:alert(1)');
  assert.doesNotMatch(html, /href="javascript:/i);
  assert.doesNotMatch(html, /BIT-Connect|bitedu\.co\.in/i);
});

test('student recovery verification is single-use copy with escaped identity and a safe URL', () => {
  const html = createRecoveryEmailVerificationTemplate(
    '<Student Name>',
    'https://students.example.edu/verify-recovery-email?token=safe-token',
  );
  assert.match(html, /&lt;Student Name&gt;/);
  assert.match(html, /single-use and expires in one hour/i);
  assert.match(html, /https:\/\/students\.example\.edu\/verify-recovery-email\?token=safe-token/);
  assert.doesNotMatch(html, /temporary password/i);
});
