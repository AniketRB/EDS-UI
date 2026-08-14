import { handleGetRequest, handlePostRequest } from "@/api/common.api";
import { API_ENDPOINTS } from "@/utils/api.constants";
import {
  buildEchoListQuery,
  buildEchoSubmissionTransport,
  normalizeEchoFeedResponse,
  normalizeEchoSubmissionResponse,
  normalizeOwnEchoListResponse,
} from "@/utils/echo";

export const getOwnEchoes = async (page = 1) =>
  normalizeOwnEchoListResponse(
    await handleGetRequest(
      `${API_ENDPOINTS.SCHOOL.ECHO.MINE}?${buildEchoListQuery(page)}`,
    ),
  );

export const getSchoolEchoFeed = async (page = 1) =>
  normalizeEchoFeedResponse(
    await handleGetRequest(
      `${API_ENDPOINTS.SCHOOL.ECHO.FEED}?${buildEchoListQuery(page)}`,
    ),
  );

export const getClassEchoFeed = async (page = 1) =>
  normalizeEchoFeedResponse(
    await handleGetRequest(
      `${API_ENDPOINTS.SCHOOL.ECHO.CLASS_FEED}?${buildEchoListQuery(page)}`,
    ),
  );

export const submitStudentEcho = async ({ values, idempotencyKey }) => {
  const transport = buildEchoSubmissionTransport({ values, idempotencyKey });
  return normalizeEchoSubmissionResponse(
    await handlePostRequest(transport.url, transport.body, {
      headers: transport.headers,
    }),
  );
};
