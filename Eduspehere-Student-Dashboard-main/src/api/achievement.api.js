import { handleGetRequest, handlePostRequest } from "@/api/common.api";
import { API_ENDPOINTS } from "@/utils/api.constants";
import {
  buildAchievementListQuery,
  buildAchievementSubmissionTransport,
  normalizeAchievementSubmissionResponse,
  normalizeAchievementCategoriesResponse,
  normalizeOwnAchievementListResponse,
} from "@/utils/achievements";

export const getAchievementCategories = async () =>
  normalizeAchievementCategoriesResponse(
    await handleGetRequest(API_ENDPOINTS.SCHOOL.ACHIEVEMENTS.CATEGORIES),
  );

export const getOwnAchievements = async ({
  page = 1,
  displayStatus = "ALL",
} = {}) =>
  normalizeOwnAchievementListResponse(
    await handleGetRequest(
      `${API_ENDPOINTS.SCHOOL.ACHIEVEMENTS.MINE}?${buildAchievementListQuery({
        page,
        displayStatus,
      })}`,
    ),
    { expectedDisplayStatus: displayStatus },
  );

export const submitStudentAchievement = async ({ values, idempotencyKey }) => {
  const transport = buildAchievementSubmissionTransport({
    values,
    idempotencyKey,
  });
  return normalizeAchievementSubmissionResponse(
    await handlePostRequest(transport.url, transport.body, {
      headers: transport.headers,
    }),
  );
};
