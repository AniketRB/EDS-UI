import assert from 'node:assert/strict';
import test from 'node:test';
import { buildCollectiveQuizFeedback } from '@/domain/quizzes/collectiveFeedback.js';

test('collective quiz feedback identifies strengths and improvement areas after unlock', () => {
  assert.deepEqual(
    buildCollectiveQuizFeedback({
      score: 2,
      maxScore: 3,
      answerKeyUnlocked: true,
      questions: [
        { sortOrder: 0, isCorrect: true },
        { sortOrder: 1, isCorrect: false },
        { sortOrder: 2, isCorrect: true },
      ],
    }),
    {
      performance: 'DEVELOPING',
      percentage: 67,
      summary: 'You understand several key ideas and have a clear next set of topics to practise.',
      strengths: ['Questions answered correctly: 1, 3'],
      areasForImprovement: ['Questions to revisit: 2'],
      suggestions: [
        'Review the missed questions and their explanations before attempting similar work.',
      ],
    },
  );
});

test('collective quiz feedback does not reveal question correctness before unlock', () => {
  const feedback = buildCollectiveQuizFeedback({
    score: 4,
    maxScore: 4,
    answerKeyUnlocked: false,
    questions: [{ sortOrder: 0, isCorrect: true }],
  });
  assert.equal(feedback.performance, 'STRONG');
  assert.deepEqual(feedback.strengths, []);
  assert.deepEqual(feedback.areasForImprovement, []);
});
