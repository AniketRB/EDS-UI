import { handleGetRequest, handlePostRequest } from "@/api/common.api";
import { API_ENDPOINTS } from "@/utils/api.constants";

const unwrap = (response) => response?.data ?? response;

export const getOwnResponseFeedback = async ({ targetType, targetId }) => {
  const query = new URLSearchParams({ targetType, targetId });
  const data = unwrap(
    await handleGetRequest(
      `${API_ENDPOINTS.SCHOOL.RESPONSE_FEEDBACK.MINE}?${query}`,
    ),
  );
  return data?.feedback ?? null;
};

export const saveResponseFeedback = async ({
  targetType,
  targetId,
  tags,
}) => {
  const data = unwrap(
    await handlePostRequest(API_ENDPOINTS.SCHOOL.RESPONSE_FEEDBACK.INDEX, {
      feedback: { targetType, targetId, tags },
    }),
  );
  return data.feedback;
};
