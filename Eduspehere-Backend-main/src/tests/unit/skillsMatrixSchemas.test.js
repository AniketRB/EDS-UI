import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import {
  skillDefinitionSchema,
  studentSkillParamsSchema,
  studentSkillsParamsSchema,
  verifyStudentSkillSchema,
} from '@/schema/edusphere/skillsMatrix.schema.js';

test('Skills Matrix definitions are bounded and server-scoped', () => {
  assert.equal(
    skillDefinitionSchema.safeParse({
      skill: { name: 'Critical thinking', category: 'Thinking', sortOrder: 10 },
    }).success,
    true,
  );
  assert.equal(
    skillDefinitionSchema.safeParse({
      skill: {
        name: 'Critical thinking',
        category: 'Thinking',
        schoolId: crypto.randomUUID(),
      },
    }).success,
    false,
  );
});

test('Skills Matrix verification accepts only levels one through five', () => {
  assert.equal(verifyStudentSkillSchema.safeParse({ skill: { level: 1 } }).success, true);
  assert.equal(verifyStudentSkillSchema.safeParse({ skill: { level: '5' } }).success, true);
  assert.equal(verifyStudentSkillSchema.safeParse({ skill: { level: 0 } }).success, false);
  assert.equal(verifyStudentSkillSchema.safeParse({ skill: { level: 6 } }).success, false);
  assert.equal(
    verifyStudentSkillSchema.safeParse({
      skill: { level: 3, verifiedById: crypto.randomUUID() },
    }).success,
    false,
  );
});

test('Skills Matrix path identities are strict UUIDs', () => {
  const studentUserId = crypto.randomUUID();
  const skillId = crypto.randomUUID();
  assert.equal(studentSkillsParamsSchema.safeParse({ studentUserId }).success, true);
  assert.equal(studentSkillParamsSchema.safeParse({ studentUserId, skillId }).success, true);
  assert.equal(
    studentSkillParamsSchema.safeParse({ studentUserId, skillId, schoolId: crypto.randomUUID() })
      .success,
    false,
  );
  assert.equal(studentSkillsParamsSchema.safeParse({ studentUserId: 'current' }).success, false);
});
