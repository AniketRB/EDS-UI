import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import YAML from 'yaml';

const document = YAML.parse(
  fs.readFileSync(new URL('../../../docs/api/edusphere-openapi.yaml', import.meta.url), 'utf8'),
);

test('OpenAPI documents the mounted secure quiz lifecycle without hard deletion', () => {
  assert.ok(document.paths['/school/quizzes/teacher'].get);
  assert.ok(document.paths['/school/quizzes/teacher'].post);
  assert.ok(document.paths['/school/quizzes/teacher/{quizId}'].patch);
  assert.equal(document.paths['/school/quizzes/teacher/{quizId}'].delete, undefined);
  assert.ok(document.paths['/school/quizzes/teacher/{quizId}/duplicate'].post);
  assert.ok(document.paths['/school/quizzes/teacher/generate-question'].post);
  assert.ok(document.paths['/school/quizzes/teacher/{quizId}/publish'].patch);
  assert.ok(document.paths['/school/quizzes/teacher/{quizId}/archive'].patch);
  assert.ok(document.paths['/school/quizzes/teacher/{quizId}/analytics'].get);
  assert.ok(document.paths['/school/quizzes/teacher/{quizId}/reminders'].post);
  assert.ok(document.paths['/school/quizzes/student'].get);
  assert.ok(document.paths['/school/quizzes/student/{quizId}/start'].post);
  assert.ok(document.paths['/school/quizzes/student/{quizId}/questions/{questionId}/answer'].patch);
  assert.ok(document.paths['/school/quizzes/student/{quizId}/submit'].post);
  assert.ok(document.paths['/school/quizzes/student/{quizId}/result'].get);
});

test('OpenAPI constrains quiz questions and describes the server-side key lock', () => {
  assert.deepEqual(document.components.schemas.QuizQuestionType.enum, [
    'MULTIPLE_CHOICE',
    'TRUE_FALSE',
  ]);
  assert.match(
    document.paths['/school/quizzes/student/{quizId}/result'].get.description,
    /server omits `correctOptionId`/,
  );
  assert.match(
    document.paths['/school/quizzes/student/{quizId}/submit'].post.description,
    /cannot duplicate QUIZ_ATTEMPTED or QUIZ_SCORE/,
  );
  assert.match(
    document.paths['/school/quizzes/student/{quizId}/questions/{questionId}/answer'].patch
      .description,
    /Correctness and score remain unset/,
  );
  assert.equal(
    document.components.schemas.QuizQuestionInput.properties.imageAssetId.format,
    'uuid',
  );
  assert.equal(
    document.components.schemas.GenerateQuizQuestionRequest.properties.generation.properties.prompt
      .maxLength,
    2000,
  );
  assert.equal(document.components.schemas.QuizQuestionInput.properties.text.maxLength, 12000);
  assert.match(
    document.components.schemas.QuizQuestionInput.properties.text.description,
    /Sanitised rich-text HTML/,
  );
  assert.match(
    document.components.schemas.SafeStudentQuizQuestion.properties.text.description,
    /rich-text HTML/,
  );
});
