import {
  handleGetRequest,
  handlePatchRequest,
  handlePostRequest,
} from "@/api/common.api";
import { API_ENDPOINTS } from "@/utils/api.constants";
import {
  buildQuizSubmissionBody,
  buildQuizAnswerBody,
  normalizeSavedQuizAnswerResponse,
  normalizeStudentQuizListResponse,
  normalizeStudentQuizResultResponse,
  normalizeStudentQuizStartResponse,
} from "@/utils/quiz";

export const getStudentQuizzes = async (status = "ALL") =>
  normalizeStudentQuizListResponse(
    await handleGetRequest(
      `${API_ENDPOINTS.SCHOOL.QUIZZES.INDEX}?status=${encodeURIComponent(status)}`,
    ),
  );

export const startStudentQuiz = async (quizId) =>
  normalizeStudentQuizStartResponse(
    await handlePostRequest(API_ENDPOINTS.SCHOOL.QUIZZES.START(quizId), {}),
  );

export const saveStudentQuizAnswer = async ({
  quizId,
  question,
  selectedOptionId,
}) =>
  normalizeSavedQuizAnswerResponse(
    await handlePatchRequest(
      API_ENDPOINTS.SCHOOL.QUIZZES.ANSWER(quizId, question.id),
      buildQuizAnswerBody(question, selectedOptionId),
    ),
    question,
  );

export const submitStudentQuiz = async ({ quizId, questions, values }) =>
  normalizeStudentQuizResultResponse(
    await handlePostRequest(
      API_ENDPOINTS.SCHOOL.QUIZZES.SUBMIT(quizId),
      buildQuizSubmissionBody(questions, values),
    ),
  );

export const getStudentQuizResult = async (quizId) =>
  normalizeStudentQuizResultResponse(
    await handleGetRequest(API_ENDPOINTS.SCHOOL.QUIZZES.RESULT(quizId)),
  );
