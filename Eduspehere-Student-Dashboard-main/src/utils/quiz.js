import { htmlToPlainText } from "./safe-content.js";

export const QUIZ_STATES = Object.freeze(["PENDING", "ATTEMPTED", "MISSED"]);

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const QUESTION_TYPES = new Set(["MULTIPLE_CHOICE", "TRUE_FALSE"]);
const QUIZ_STATE_SET = new Set(QUIZ_STATES);
const FEEDBACK_PERFORMANCE = new Set([
  "STRONG",
  "DEVELOPING",
  "NEEDS_PRACTICE",
]);

const isRecord = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const asString = (value) => {
  if (typeof value !== "string") return null;
  const normalized = value.trim();
  return normalized || null;
};

const asRichText = (value) => {
  const normalized = asString(value);
  return normalized && htmlToPlainText(normalized) ? normalized : null;
};

const asUuid = (value) => {
  const normalized = asString(value);
  return normalized && UUID_PATTERN.test(normalized) ? normalized : null;
};

const asDate = (value) => {
  const normalized = asString(value);
  return normalized && Number.isFinite(Date.parse(normalized))
    ? normalized
    : null;
};

const asInteger = (value, minimum = 0) => {
  const number = Number(value);
  return Number.isInteger(number) && number >= minimum ? number : null;
};

const unwrap = (responseValue) => {
  if (!isRecord(responseValue) || responseValue.success !== true) {
    throw new Error(
      asString(responseValue?.message) || "Quiz request was not successful",
    );
  }
  if (!isRecord(responseValue.data))
    throw new Error("Quiz response data is missing");
  return responseValue.data;
};

const normalizeSubject = (value) => {
  if (value === null || value === undefined) return null;
  const subject = isRecord(value) ? value : {};
  const id = asUuid(subject.id);
  const name = htmlToPlainText(subject.name);
  if (!id || !name) throw new Error("Quiz subject is invalid");
  return { id, name, code: htmlToPlainText(subject.code) || null };
};

const normalizeClassSection = (value) => {
  const section = isRecord(value) ? value : {};
  const id = asUuid(section.id);
  const displayName = htmlToPlainText(section.displayName);
  if (!id || !displayName) throw new Error("Quiz class section is invalid");
  return { id, displayName };
};

const normalizeMediaAsset = (value) => {
  if (value === null || value === undefined) return null;
  const asset = isRecord(value) ? value : {};
  const id = asUuid(asset.id);
  const mimeType = asString(asset.mimeType);
  const width = asInteger(asset.width, 1);
  const height = asInteger(asset.height, 1);
  let url;
  try {
    url = new URL(String(asset.url));
  } catch {
    throw new Error("A quiz image is invalid");
  }
  if (
    !id ||
    url.protocol !== "https:" ||
    !["image/jpeg", "image/png", "image/webp"].includes(mimeType) ||
    width === null ||
    height === null
  ) {
    throw new Error("A quiz image is invalid");
  }
  return {
    id,
    url: url.toString(),
    mimeType,
    width,
    height,
  };
};

const normalizeOption = (value, { rejectAnswerKey = true } = {}) => {
  const option = isRecord(value) ? value : {};
  if (rejectAnswerKey && Object.hasOwn(option, "isCorrect")) {
    throw new Error("Quiz answer key leaked into a student option");
  }
  const id = asUuid(option.id);
  const text = htmlToPlainText(option.text) || null;
  const imageAsset = normalizeMediaAsset(option.imageAsset);
  const sortOrder = asInteger(option.sortOrder);
  if (!id || (!text && !imageAsset) || sortOrder === null)
    throw new Error("A quiz option is invalid");
  return { id, text, imageAsset, sortOrder };
};

const normalizeQuestion = (value, { resultUnlocked = null } = {}) => {
  const question = isRecord(value) ? value : {};
  const lockedProjection = resultUnlocked === false;
  if (
    resultUnlocked === null &&
    (Object.hasOwn(question, "explanation") ||
      Object.hasOwn(question, "isCorrect") ||
      Object.hasOwn(question, "correctOptionId"))
  ) {
    throw new Error("Quiz answer key leaked before an attempt started");
  }
  if (
    lockedProjection &&
    ["explanation", "isCorrect", "awardedScore", "correctOptionId"].some(
      (key) => Object.hasOwn(question, key),
    )
  ) {
    throw new Error(
      "Quiz correctness leaked before the answer-key unlock time",
    );
  }

  const id = asUuid(question.id);
  const type = asString(question.type);
  const text = asRichText(question.text);
  const imageAsset = normalizeMediaAsset(question.imageAsset);
  const points = asInteger(question.points, 1);
  const sortOrder = asInteger(question.sortOrder);
  if (
    !id ||
    !QUESTION_TYPES.has(type) ||
    !text ||
    points === null ||
    sortOrder === null ||
    !Array.isArray(question.options)
  ) {
    throw new Error("A quiz question is invalid");
  }
  const options = question.options.map((option) => normalizeOption(option));
  if (options.length < 2)
    throw new Error("A quiz question has too few choices");

  const base = {
    id,
    type,
    text,
    imageAsset,
    points,
    sortOrder,
    options,
    ...(resultUnlocked === null
      ? {}
      : { selectedOptionId: asUuid(question.selectedOptionId) }),
  };
  if (resultUnlocked !== true) return base;

  const correctOptionId = asUuid(question.correctOptionId);
  const awardedScore = asInteger(question.awardedScore);
  if (
    typeof question.isCorrect !== "boolean" ||
    !correctOptionId ||
    awardedScore === null ||
    !options.some((option) => option.id === correctOptionId)
  ) {
    throw new Error("An unlocked quiz answer is invalid");
  }
  return {
    ...base,
    isCorrect: question.isCorrect,
    awardedScore,
    correctOptionId,
    explanation: asRichText(question.explanation),
  };
};

const normalizeAttemptSummary = (value) => {
  if (value === null || value === undefined) return null;
  const attempt = isRecord(value) ? value : {};
  const id = asUuid(attempt.id);
  const status = asString(attempt.status);
  const startedAt = asDate(attempt.startedAt);
  if (!id || !["IN_PROGRESS", "AUTO_SCORED"].includes(status) || !startedAt) {
    throw new Error("Quiz attempt summary is invalid");
  }
  const submittedAt = asDate(attempt.submittedAt);
  const score = attempt.score === null ? null : asInteger(attempt.score);
  const maxScore =
    attempt.maxScore === null ? null : asInteger(attempt.maxScore);
  if (
    status === "AUTO_SCORED" &&
    (!submittedAt || score === null || maxScore === null)
  ) {
    throw new Error("Scored quiz attempt summary is incomplete");
  }
  return { id, status, score, maxScore, startedAt, submittedAt };
};

const normalizeSummary = (value) => {
  const quiz = isRecord(value) ? value : {};
  const id = asUuid(quiz.id);
  const title = htmlToPlainText(quiz.title);
  const deadline = asDate(quiz.deadline);
  const answerKeyUnlockAt = asDate(quiz.answerKeyUnlockAt);
  const totalMarks = asInteger(quiz.totalMarks);
  const state = asString(quiz.state);
  if (
    !id ||
    !title ||
    !deadline ||
    !answerKeyUnlockAt ||
    totalMarks === null ||
    !QUIZ_STATE_SET.has(state) ||
    typeof quiz.answerKeyUnlocked !== "boolean"
  ) {
    throw new Error("Quiz summary is invalid");
  }
  return {
    id,
    title,
    description: htmlToPlainText(quiz.description) || null,
    instructions: htmlToPlainText(quiz.instructions) || null,
    deadline,
    answerKeyUnlockAt,
    answerKeyUnlocked: quiz.answerKeyUnlocked,
    totalMarks,
    state,
    classSection: normalizeClassSection(quiz.classSection),
    subject: normalizeSubject(quiz.subject),
    attempt: normalizeAttemptSummary(quiz.attempt),
  };
};

export const normalizeStudentQuizListResponse = (responseValue) => {
  const data = unwrap(responseValue);
  if (!Array.isArray(data.items) || !isRecord(data.counts)) {
    throw new Error("Student quiz list is incomplete");
  }
  const counts = {
    pending: asInteger(data.counts.pending),
    attempted: asInteger(data.counts.attempted),
    missed: asInteger(data.counts.missed),
  };
  if (Object.values(counts).some((value) => value === null)) {
    throw new Error("Student quiz counts are invalid");
  }
  return { items: data.items.map(normalizeSummary), counts };
};

const normalizeAttemptQuiz = (value) => {
  const quiz = isRecord(value) ? value : {};
  const id = asUuid(quiz.id);
  const title = htmlToPlainText(quiz.title);
  const deadline = asDate(quiz.deadline);
  const totalMarks = asInteger(quiz.totalMarks);
  if (
    !id ||
    !title ||
    !deadline ||
    totalMarks === null ||
    !Array.isArray(quiz.questions)
  ) {
    throw new Error("Quiz attempt payload is invalid");
  }
  return {
    id,
    title,
    description: htmlToPlainText(quiz.description) || null,
    instructions: htmlToPlainText(quiz.instructions) || null,
    deadline,
    totalMarks,
    classSection: normalizeClassSection(quiz.classSection),
    subject: normalizeSubject(quiz.subject),
    questions: quiz.questions.map((question) => normalizeQuestion(question)),
  };
};

const normalizeSavedAnswer = (value, questions) => {
  const answer = isRecord(value) ? value : {};
  if (
    ["isCorrect", "score", "awardedScore", "correctOptionId"].some((key) =>
      Object.hasOwn(answer, key),
    )
  ) {
    throw new Error("Quiz answer key leaked into a saved answer");
  }
  const questionId = asUuid(answer.questionId);
  const selectedOptionId = asUuid(answer.selectedOptionId);
  const savedAt = asDate(answer.savedAt);
  const question = questions.find((item) => item.id === questionId);
  if (
    !questionId ||
    !selectedOptionId ||
    !savedAt ||
    !question?.options.some((option) => option.id === selectedOptionId)
  ) {
    throw new Error("A saved quiz answer is invalid");
  }
  return { questionId, selectedOptionId, savedAt };
};

const normalizeResultData = (value) => {
  const data = isRecord(value) ? value : {};
  const attemptId = asUuid(data.attemptId);
  const score = asInteger(data.score);
  const maxScore = asInteger(data.maxScore);
  const submittedAt = asDate(data.submittedAt);
  const answerKey = isRecord(data.answerKey) ? data.answerKey : {};
  const unlockAt = asDate(answerKey.unlockAt);
  const quiz = isRecord(data.quiz) ? data.quiz : {};
  const feedback = isRecord(data.overallFeedback) ? data.overallFeedback : {};
  const feedbackList = (items, label) => {
    if (!Array.isArray(items))
      throw new Error(`Quiz ${label} feedback is invalid`);
    return items.map((item) => {
      const normalized = htmlToPlainText(item);
      if (!normalized) throw new Error(`Quiz ${label} feedback is invalid`);
      return normalized;
    });
  };
  if (
    !attemptId ||
    score === null ||
    maxScore === null ||
    !submittedAt ||
    typeof answerKey.unlocked !== "boolean" ||
    !unlockAt ||
    !asUuid(quiz.id) ||
    !htmlToPlainText(quiz.title) ||
    !asDate(quiz.deadline) ||
    !Array.isArray(quiz.questions) ||
    !FEEDBACK_PERFORMANCE.has(feedback.performance) ||
    asInteger(feedback.percentage) === null ||
    !htmlToPlainText(feedback.summary)
  ) {
    throw new Error("Quiz result is invalid");
  }
  return {
    idempotentReplay: data.idempotentReplay === true,
    attemptId,
    score,
    maxScore,
    submittedAt,
    answerKey: { unlocked: answerKey.unlocked, unlockAt },
    overallFeedback: {
      performance: feedback.performance,
      percentage: asInteger(feedback.percentage),
      summary: htmlToPlainText(feedback.summary),
      strengths: feedbackList(feedback.strengths, "strength"),
      areasForImprovement: feedbackList(
        feedback.areasForImprovement,
        "improvement",
      ),
      suggestions: feedbackList(feedback.suggestions, "suggestion"),
    },
    quiz: {
      id: asUuid(quiz.id),
      title: htmlToPlainText(quiz.title),
      description: htmlToPlainText(quiz.description) || null,
      deadline: asDate(quiz.deadline),
      classSection: normalizeClassSection(quiz.classSection),
      subject: normalizeSubject(quiz.subject),
      questions: quiz.questions.map((question) =>
        normalizeQuestion(question, { resultUnlocked: answerKey.unlocked }),
      ),
    },
  };
};

export const normalizeStudentQuizStartResponse = (responseValue) => {
  const data = unwrap(responseValue);
  if (data.state === "ATTEMPTED") {
    return { state: "ATTEMPTED", result: normalizeResultData(data.result) };
  }
  const attempt = isRecord(data.attempt) ? data.attempt : {};
  const id = asUuid(attempt.id);
  const startedAt = asDate(attempt.startedAt);
  if (
    data.state !== "IN_PROGRESS" ||
    !id ||
    attempt.status !== "IN_PROGRESS" ||
    !startedAt
  ) {
    throw new Error("Quiz start response is invalid");
  }
  const quiz = normalizeAttemptQuiz(data.quiz);
  if (!Array.isArray(data.savedAnswers)) {
    throw new Error("Saved quiz answers are missing");
  }
  const savedAnswers = data.savedAnswers.map((answer) =>
    normalizeSavedAnswer(answer, quiz.questions),
  );
  if (
    new Set(savedAnswers.map((answer) => answer.questionId)).size !==
    savedAnswers.length
  ) {
    throw new Error("Saved quiz answers contain duplicates");
  }
  return {
    state: "IN_PROGRESS",
    attempt: { id, status: "IN_PROGRESS", startedAt },
    savedAnswers,
    quiz,
  };
};

export const normalizeSavedQuizAnswerResponse = (responseValue, question) => {
  const data = unwrap(responseValue);
  const answer = normalizeSavedAnswer(data, [question]);
  if (typeof data.idempotentReplay !== "boolean") {
    throw new Error("Quiz answer save acknowledgement is invalid");
  }
  return { ...answer, idempotentReplay: data.idempotentReplay };
};

export const buildQuizAnswerBody = (question, selectedOptionId) => {
  const optionId = asUuid(selectedOptionId);
  if (
    !optionId ||
    !question?.options?.some((option) => option.id === optionId)
  ) {
    throw new Error("Choose a valid answer before saving");
  }
  return { answer: { selectedOptionId: optionId } };
};

export const normalizeStudentQuizResultResponse = (responseValue) =>
  normalizeResultData(unwrap(responseValue));

export const buildQuizSubmissionBody = (questions, values) => ({
  answers: questions.map((question) => {
    const selectedOptionId = asUuid(values?.[question.id]);
    if (
      !selectedOptionId ||
      !question.options.some((option) => option.id === selectedOptionId)
    ) {
      throw new Error("Every quiz question requires one valid answer");
    }
    return { questionId: question.id, selectedOptionId };
  }),
});
