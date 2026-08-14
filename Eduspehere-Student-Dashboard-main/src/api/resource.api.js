import { handleGetRequest, handlePostRequest } from "@/api/common.api";
import { API_ENDPOINTS } from "@/utils/api.constants";
import {
  buildResourceListQuery,
  normalizeHomeworkSubmissionResponse,
  normalizeResourceAcknowledgementResponse,
  normalizeStudentResourceListResponse,
} from "@/utils/resources";

export const getStudentResources = async (filters) =>
  normalizeStudentResourceListResponse(
    await handleGetRequest(
      `${API_ENDPOINTS.SCHOOL.RESOURCES.INDEX}?${buildResourceListQuery(filters)}`,
    ),
  );

export const acknowledgeStudentResource = async (resourceId) =>
  normalizeResourceAcknowledgementResponse(
    await handlePostRequest(
      API_ENDPOINTS.SCHOOL.RESOURCES.ACKNOWLEDGE(resourceId),
      {},
    ),
    resourceId,
  );

export const submitStudentHomework = async ({ resourceId, body }) =>
  normalizeHomeworkSubmissionResponse(
    await handlePostRequest(
      API_ENDPOINTS.SCHOOL.RESOURCES.HOMEWORK_SUBMISSION(resourceId),
      body,
    ),
    resourceId,
  );
