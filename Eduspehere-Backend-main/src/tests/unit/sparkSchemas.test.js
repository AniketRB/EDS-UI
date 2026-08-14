import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import {
  createSparkPromptSchema,
  generateSparkLibrarySchema,
  importSparkLibrarySchema,
  moderateSparkResponseSchema,
  scheduleSparkLibrarySchema,
  sparkPromptActivityQuerySchema,
  submitSparkResponseSchema,
  upsertSparkWallSelectionSchema,
} from '@/schema/edusphere/spark.schema.js';

test('Spark library import is text-only or MCQ-only and bounded to 500 rows', () => {
  assert.equal(
    importSparkLibrarySchema.safeParse({
      import: {
        type: 'TEXT',
        fileName: 'text-sparks.xlsx',
        rows: [
          {
            rowId: '1',
            promptText: 'What is one small way to help your class today?',
            category: 'Kindness',
            gradeBand: 'Grades 6-8',
            notes: '',
            options: [],
          },
        ],
      },
    }).success,
    true,
  );
  assert.equal(
    importSparkLibrarySchema.safeParse({
      import: {
        type: 'MCQ',
        rows: Array.from({ length: 501 }, (_, index) => ({
          rowId: String(index + 1),
          promptText: 'Which classroom habit should we practise today?',
          options: ['Listening', 'Sharing'],
        })),
      },
    }).success,
    false,
  );
});

test('AI Spark generation is review-bounded and cannot schedule content', () => {
  assert.equal(
    generateSparkLibrarySchema.safeParse({
      generation: {
        type: 'MCQ',
        count: 10,
        theme: 'Teamwork',
        gradeBand: 'Grades 6-8',
      },
    }).success,
    true,
  );
  assert.equal(
    generateSparkLibrarySchema.safeParse({
      generation: {
        type: 'TEXT',
        count: 11,
        theme: 'Curiosity',
        gradeBand: 'Grade 7',
        promptDate: '2026-08-01',
      },
    }).success,
    false,
  );
});

test('Spark library scheduling requires explicit items, audience, and safe weekdays', () => {
  assert.equal(
    scheduleSparkLibrarySchema.safeParse({
      schedule: {
        itemIds: [crypto.randomUUID(), crypto.randomUUID()],
        audience: {
          scope: 'CLASSES',
          classSectionIds: [crypto.randomUUID()],
        },
        startDate: '2026-08-03',
        weekdays: [1, 3, 5],
        excludedDates: ['2026-08-15'],
        commit: false,
      },
    }).success,
    true,
  );
  assert.equal(
    scheduleSparkLibrarySchema.safeParse({
      schedule: {
        itemIds: [crypto.randomUUID()],
        audience: { scope: 'GLOBAL' },
        startDate: '2026-08-03',
        weekdays: [0, 6],
      },
    }).success,
    false,
  );
});

test('Spark activity roster is paginated and accepts only bounded workflow filters', () => {
  const classSectionId = crypto.randomUUID();
  const parsed = sparkPromptActivityQuerySchema.parse({
    page: '2',
    limit: '50',
    status: 'PENDING',
    classSectionId,
  });

  assert.deepEqual(parsed, {
    page: 2,
    limit: 50,
    status: 'PENDING',
    classSectionId,
  });
  assert.equal(
    sparkPromptActivityQuerySchema.safeParse({
      page: 1,
      limit: 101,
      status: 'ALL',
    }).success,
    false,
  );
  assert.equal(
    sparkPromptActivityQuerySchema.safeParse({
      page: 1,
      limit: 20,
      status: 'ALL',
      studentName: 'David',
    }).success,
    false,
  );
});

test('Spark prompt input is strict and keeps tenant and time windows server owned', () => {
  assert.equal(
    createSparkPromptSchema.safeParse({
      prompt: {
        audience: {
          scope: 'CLASSES',
          classSectionIds: [crypto.randomUUID(), crypto.randomUUID()],
        },
        type: 'TEXT',
        promptText: 'What small action could make your classroom more welcoming today?',
        promptDate: '2026-07-13',
      },
    }).success,
    true,
  );
  assert.equal(
    createSparkPromptSchema.safeParse({
      prompt: {
        audience: { scope: 'GLOBAL' },
        type: 'TEXT',
        promptText: 'What could help your team?',
        promptDate: '2026-02-30',
      },
    }).success,
    false,
  );
  assert.equal(
    createSparkPromptSchema.safeParse({
      prompt: {
        audience: { scope: 'GLOBAL' },
        type: 'TEXT',
        promptText: 'What could help your team collaborate more thoughtfully?',
        promptDate: '2026-07-13',
        schoolId: crypto.randomUUID(),
        launchAt: '2026-07-13T00:00:00.000Z',
      },
    }).success,
    false,
  );
});

test('Spark formats support text, image options, and image-led prompts', () => {
  const optionAssetId = crypto.randomUUID();
  const promptAssetId = crypto.randomUUID();
  assert.equal(
    createSparkPromptSchema.safeParse({
      prompt: {
        audience: { scope: 'GLOBAL' },
        type: 'MCQ',
        promptText: 'Which image best represents collaboration in your class today?',
        options: [
          { id: 'one', text: 'Working together' },
          { id: 'two', imageAssetId: optionAssetId },
        ],
        promptDate: '2026-07-13',
      },
    }).success,
    true,
  );
  assert.equal(
    createSparkPromptSchema.safeParse({
      prompt: {
        audience: { scope: 'GLOBAL' },
        type: 'IMAGE',
        promptText: 'What do you notice in this image and why does it matter?',
        imageAssetId: promptAssetId,
        promptDate: '2026-07-13',
      },
    }).success,
    true,
  );
  assert.equal(
    createSparkPromptSchema.safeParse({
      prompt: {
        audience: { scope: 'GLOBAL' },
        type: 'IMAGE',
        promptText: 'External image URLs cannot bypass the reusable media vault.',
        imageUrl: 'https://example.edu/prompt.png',
        promptDate: '2026-07-13',
      },
    }).success,
    false,
  );
});

test('Spark participation captures one open response without correctness fields', () => {
  assert.equal(
    submitSparkResponseSchema.safeParse({
      response: { text: 'I would listen first and invite everyone to share one idea.' },
    }).success,
    true,
  );
  assert.equal(
    submitSparkResponseSchema.safeParse({
      response: { text: 'A thoughtful answer', correct: true, points: 50 },
    }).success,
    false,
  );
  assert.equal(
    submitSparkResponseSchema.safeParse({
      response: { selectedOptionId: 'option_one' },
    }).success,
    true,
  );
});

test('Spark moderation separates nomination from Class Teacher outcomes', () => {
  for (const action of ['NOMINATE', 'APPROVE', 'SKIP']) {
    assert.equal(moderateSparkResponseSchema.safeParse({ moderation: { action } }).success, true);
  }
  assert.equal(
    moderateSparkResponseSchema.safeParse({ moderation: { action: 'REJECT' } }).success,
    false,
  );
  assert.equal(
    moderateSparkResponseSchema.safeParse({
      moderation: { action: 'APPROVE', points: 10 },
    }).success,
    false,
  );
});

test('blind Wall selection accepts only opaque unique tokens and at most three picks', () => {
  const token = 'a'.repeat(64);
  assert.equal(
    upsertSparkWallSelectionSchema.safeParse({
      selection: {
        classSectionId: crypto.randomUUID(),
        weekStart: '2026-07-13',
        selectionTokens: [token],
      },
    }).success,
    true,
  );
  assert.equal(
    upsertSparkWallSelectionSchema.safeParse({
      selection: {
        classSectionId: crypto.randomUUID(),
        weekStart: '2026-07-13',
        selectionTokens: [token, token],
      },
    }).success,
    false,
  );
  assert.equal(
    upsertSparkWallSelectionSchema.safeParse({
      selection: {
        classSectionId: crypto.randomUUID(),
        weekStart: '2026-07-13',
        selectionTokens: Array.from({ length: 4 }, (_, index) => `${index}`.repeat(64)),
      },
    }).success,
    false,
  );
});
