export const QUIZ_FEEDBACK_BANDS = Object.freeze([
  Object.freeze({ minimumPercent: 80, performance: 'STRONG' }),
  Object.freeze({ minimumPercent: 60, performance: 'DEVELOPING' }),
  Object.freeze({ minimumPercent: 0, performance: 'NEEDS_PRACTICE' }),
]);

const copyByPerformance = Object.freeze({
  STRONG: Object.freeze({
    summary: 'Strong overall performance. Keep consolidating the ideas you already understand.',
    suggestion: 'Review the few missed questions, then try a more challenging practice set.',
  }),
  DEVELOPING: Object.freeze({
    summary: 'You understand several key ideas and have a clear next set of topics to practise.',
    suggestion:
      'Review the missed questions and their explanations before attempting similar work.',
  }),
  NEEDS_PRACTICE: Object.freeze({
    summary: 'This attempt identifies foundations that need more guided practice.',
    suggestion:
      'Revisit the lesson material, ask for help where needed, and practise one topic at a time.',
  }),
});

export const buildCollectiveQuizFeedback = ({ score, maxScore, questions, answerKeyUnlocked }) => {
  const percent = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
  const band = QUIZ_FEEDBACK_BANDS.find(({ minimumPercent }) => percent >= minimumPercent);
  const copy = copyByPerformance[band.performance];
  const correct = answerKeyUnlocked
    ? questions.filter((question) => question.isCorrect).map((question) => question.sortOrder + 1)
    : [];
  const incorrect = answerKeyUnlocked
    ? questions.filter((question) => !question.isCorrect).map((question) => question.sortOrder + 1)
    : [];
  return {
    performance: band.performance,
    percentage: percent,
    summary: copy.summary,
    strengths: correct.length ? [`Questions answered correctly: ${correct.join(', ')}`] : [],
    areasForImprovement: incorrect.length ? [`Questions to revisit: ${incorrect.join(', ')}`] : [],
    suggestions: [copy.suggestion],
  };
};
