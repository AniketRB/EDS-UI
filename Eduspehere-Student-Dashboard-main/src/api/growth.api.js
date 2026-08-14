import { handleGetRequest } from "@/api/common.api";
import { API_ENDPOINTS } from "@/utils/api.constants";
import {
  normalizeOwnGrowthResponse,
  normalizeOwnObservationsResponse,
  normalizeOwnPointHistoryResponse,
} from "@/utils/growth";

export const getOwnGrowth = async (limit = 20) =>
  normalizeOwnGrowthResponse(
    await handleGetRequest(
      `${API_ENDPOINTS.SCHOOL.GROWTH.ME}?limit=${encodeURIComponent(limit)}`,
    ),
  );

export const getOwnPointHistory = async (page = 1, limit = 20) =>
  normalizeOwnPointHistoryResponse(
    await handleGetRequest(
      `${API_ENDPOINTS.SCHOOL.GROWTH.MY_POINTS}?page=${encodeURIComponent(page)}&limit=${encodeURIComponent(limit)}`,
    ),
  );

export const getOwnObservations = async (page = 1, limit = 20) =>
  normalizeOwnObservationsResponse(
    await handleGetRequest(
      `${API_ENDPOINTS.SCHOOL.GROWTH.MY_OBSERVATIONS}?page=${encodeURIComponent(page)}&limit=${encodeURIComponent(limit)}`,
    ),
  );
