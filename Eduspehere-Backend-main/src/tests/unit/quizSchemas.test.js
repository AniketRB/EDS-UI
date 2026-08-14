import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createQuizSchema,
  generateQuizQuestionSchema,
  listTeacherQuizzesQuerySchema,
  listStudentQuizzesQuerySchema,
  quizQuestionParamsSchema,
  saveQuizAnswerSchema,
  submitQuizSchema,
  updateTeacherQuizSchema,
} from '@/schema/edusphere/quiz.schema.js';

const classSectionId = 'ef69a9aa-e0c5-4cb4-97f5-b551bf2bd8ee';
const classSubjectId = '92fe48ea-5094-4914-b6f9-4ed5d36217bd';
const questionId = 'fe1f233c-0d7b-4cf2-8db4-bd31c27663d4';
const optionId = '27ba5f6f-268f-42a8-86c4-fda67b0c4f35';
const imageAssetId = '82b7f098-8567-41dd-a410-49e252b075ed';

const quiz = {
  classSectionId,
  classSubjectId,
  title: 'Secure science check',
  deadline: '2026-07-20T10:00:00.000Z',
  answerKeyUnlockAt: '2026-07-20T10:00:00.000Z',
  questions: [
    {
      type: 'TRUE_FALSE',
      text: 'Water freezes at zero degrees Celsius.',
      points: 2,
      options: [
        { text: 'True', isCorrect: true },
        { text: 'False', isCorrect: false },
      ],
    },
  ],
};

test('accepts only strict auto-scoreable quiz inputs with a post-deadline key', () => {
  const result = createQuizSchema.parse({
    quiz: { ...quiz, availableFrom: '2026-07-20T09:00:00.000Z' },
  });
  assert.equal(result.quiz.questions[0].type, 'TRUE_FALSE');
  assert.equal(result.quiz.availableFrom, '2026-07-20T09:00:00.000Z');
  assert.throws(() =>
    createQuizSchema.parse({
      quiz: {
        ...quiz,
        availableFrom: quiz.deadline,
      },
    }),
  );
  assert.throws(() =>
    createQuizSchema.parse({
      quiz: {
        ...quiz,
        answerKeyUnlockAt: '2026-07-20T09:59:59.000Z',
      },
    }),
  );
  assert.throws(() => createQuizSchema.parse({ quiz: { ...quiz, unexpected: true } }));
});

test('sanitises quiz question rich text while preserving supported formatting', () => {
  const result = createQuizSchema.parse({
    quiz: {
      ...quiz,
      questions: [
        {
          ...quiz.questions[0],
          text:
            '<h2 onclick="steal()">Water states</h2><p>Choose <strong>one</strong>.</p><script>alert(1)</script><a href="javascript:alert(2)">unsafe link</a>',
        },
      ],
    },
  });

  assert.equal(
    result.quiz.questions[0].text,
    '<h2>Water states</h2><p>Choose <strong>one</strong>.</p>unsafe link',
  );
  assert.throws(() =>
    createQuizSchema.parse({
      quiz: {
        ...quiz,
        questions: [{ ...quiz.questions[0], text: '<p><br></p>' }],
      },
    }),
  );
});

test('rejects ambiguous keys, duplicate choices, and non-auto-scoreable questions', () => {
  assert.throws(() =>
    createQuizSchema.parse({
      quiz: {
        ...quiz,
        questions: [
          {
            type: 'MULTIPLE_CHOICE',
            text: 'Choose one.',
            points: 1,
            options: [
              { text: 'Same', isCorrect: true },
              { text: 'same', isCorrect: true },
            ],
          },
        ],
      },
    }),
  );
  assert.throws(() =>
    createQuizSchema.parse({
      quiz: {
        ...quiz,
        questions: [{ ...quiz.questions[0], type: 'SHORT_ANSWER' }],
      },
    }),
  );
});

test('quiz questions and options accept only bounded Media Vault references', () => {
  const parsed = createQuizSchema.parse({
    quiz: {
      ...quiz,
      questions: [
        {
          ...quiz.questions[0],
          imageAssetId,
          options: [
            { text: 'True', imageAssetId, isCorrect: true },
            { text: 'False', isCorrect: false },
          ],
        },
      ],
    },
  });
  assert.equal(parsed.quiz.questions[0].imageAssetId, imageAssetId);
  assert.throws(() =>
    createQuizSchema.parse({
      quiz: {
        ...quiz,
        questions: [
          {
            type: 'MULTIPLE_CHOICE',
            text: 'Choose the matching image.',
            points: 1,
            options: [
              { text: '', isCorrect: true },
              { text: 'Second', isCorrect: false },
            ],
          },
        ],
      },
    }),
  );
});

test('AI question generation is mapped, typed, and bounded', () => {
  assert.deepEqual(
    generateQuizQuestionSchema.parse({
      generation: {
        classSectionId,
        classSubjectId,
        type: 'MULTIPLE_CHOICE',
        prompt: 'Assess the difference between mass and weight.',
      },
    }),
    {
      generation: {
        classSectionId,
        classSubjectId,
        type: 'MULTIPLE_CHOICE',
        prompt: 'Assess the difference between mass and weight.',
        difficulty: 'medium',
        points: 1,
      },
    },
  );
  assert.throws(() =>
    generateQuizQuestionSchema.parse({
      generation: {
        classSectionId,
        classSubjectId,
        type: 'SHORT_ANSWER',
        prompt: 'Explain gravity.',
      },
    }),
  );
});

test('requires one selected option per unique submitted question', () => {
  assert.deepEqual(
    submitQuizSchema.parse({ answers: [{ questionId, selectedOptionId: optionId }] }),
    {
      answers: [{ questionId, selectedOptionId: optionId }],
    },
  );
  assert.throws(() =>
    submitQuizSchema.parse({
      answers: [
        { questionId, selectedOptionId: optionId },
        { questionId, selectedOptionId: 'fe8df568-972e-47d0-b896-f720fc51c6f1' },
      ],
    }),
  );
});

test('student list filtering admits only the documented lifecycle tabs', () => {
  assert.equal(listStudentQuizzesQuerySchema.parse({}).status, 'ALL');
  assert.equal(listStudentQuizzesQuerySchema.parse({ status: 'MISSED' }).status, 'MISSED');
  assert.throws(() => listStudentQuizzesQuerySchema.parse({ status: 'PEERS' }));
});

test('teacher list filtering is paginated and bounded to documented lifecycle states', () => {
  assert.deepEqual(listTeacherQuizzesQuerySchema.parse({}), {
    page: 1,
    limit: 20,
    status: 'ALL',
  });
  assert.equal(
    listTeacherQuizzesQuerySchema.parse({ status: 'SCHEDULED', classSectionId }).classSectionId,
    classSectionId,
  );
  assert.throws(() => listTeacherQuizzesQuerySchema.parse({ limit: 101 }));
  assert.throws(() => listTeacherQuizzesQuerySchema.parse({ status: 'MISSED' }));
});

test('quiz updates separate full pre-opening edits from active configuration changes', () => {
  const expectedUpdatedAt = '2026-07-19T10:00:00.000Z';
  assert.equal(
    updateTeacherQuizSchema.parse({
      update: { mode: 'FULL', expectedUpdatedAt, quiz },
    }).update.mode,
    'FULL',
  );
  assert.equal(
    updateTeacherQuizSchema.parse({
      update: {
        mode: 'ACTIVE_CONFIGURATION',
        expectedUpdatedAt,
        configuration: {
          title: quiz.title,
          description: null,
          instructions: null,
          deadline: quiz.deadline,
          answerKeyUnlockAt: quiz.answerKeyUnlockAt,
        },
      },
    }).update.mode,
    'ACTIVE_CONFIGURATION',
  );
  assert.throws(() =>
    updateTeacherQuizSchema.parse({
      update: {
        mode: 'ACTIVE_CONFIGURATION',
        expectedUpdatedAt,
        configuration: {
          title: quiz.title,
          deadline: quiz.deadline,
          answerKeyUnlockAt: quiz.answerKeyUnlockAt,
          questions: quiz.questions,
        },
      },
    }),
  );
});

test('answer autosave accepts only one strict selected option and both path identifiers', () => {
  assert.deepEqual(saveQuizAnswerSchema.parse({ answer: { selectedOptionId: optionId } }), {
    answer: { selectedOptionId: optionId },
  });
  assert.deepEqual(quizQuestionParamsSchema.parse({ quizId: classSectionId, questionId }), {
    quizId: classSectionId,
    questionId,
  });
  assert.throws(() =>
    saveQuizAnswerSchema.parse({ answer: { selectedOptionId: optionId, isCorrect: true } }),
  );
});
