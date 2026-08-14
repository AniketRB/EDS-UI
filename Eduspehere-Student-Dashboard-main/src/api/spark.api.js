import { handleGetRequest, handlePostRequest } from "@/api/common.api";
import { API_ENDPOINTS } from "@/utils/api.constants";
import {
  buildSparkSubmissionTransport,
  normalizeSparkSubmissionResponse,
  normalizeSparkTodayResponse,
} from "@/utils/spark";

export const getTodaySpark = async () =>
  normalizeSparkTodayResponse(
    await handleGetRequest(API_ENDPOINTS.SCHOOL.SPARK.TODAY),
  );

export const submitSparkResponse = async ({ promptId, values }) => {
  const transport = buildSparkSubmissionTransport({ promptId, values });
  return normalizeSparkSubmissionResponse(
    await handlePostRequest(transport.url, transport.body),
    transport.body.response,
  );
};
