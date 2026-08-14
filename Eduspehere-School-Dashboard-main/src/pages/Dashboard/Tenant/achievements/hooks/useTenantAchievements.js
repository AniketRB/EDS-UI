import axiosInstance from "@/core/axios";
import { API_ENDPOINTS, QUERY_KEYS } from "@/utils/api.constants";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useRef } from "react";
import {
  createIdempotencyKeyManager,
  idempotencyRequestConfig,
} from "../../../SystemAdmin/Schools/utils/idempotency.utils";
import {
  buildTenantAchievementVerificationSearchParams,
  getTenantAchievementFingerprint,
  projectTenantAchievement,
} from "../utils/tenantAchievements.utils";

const selectPayload = (response) => response?.data ?? response;
const statusOf = (error) => Number(error?.response?.status ?? 0);

export const useTenantAchievementVerification = (filters, enabled = true) =>
  useQuery({
    queryKey: [...QUERY_KEYS.TENANT.ACHIEVEMENT_VERIFICATION, filters],
    queryFn: async () => {
      const query = buildTenantAchievementVerificationSearchParams(filters);
      const response = await axiosInstance.get(
        `${API_ENDPOINTS.SCHOOL.ACHIEVEMENT_VERIFICATION}?${query}`,
      );
      const payload = selectPayload(response.data);
      return {
        effectiveStatus: payload?.effectiveStatus,
        items: Array.isArray(payload?.items)
          ? payload.items.map(projectTenantAchievement)
          : [],
        pagination: payload?.pagination,
      };
    },
    enabled,
    placeholderData: keepPreviousData,
    gcTime: 0,
    retry: (failureCount, error) =>
      ![401, 403, 404].includes(statusOf(error)) && failureCount < 2,
  });

const projectCategory = (category) => ({
  id: category.id,
  name: category.name,
  slug: category.slug,
  minPoints: Number(category.minPoints),
  maxPoints: Number(category.maxPoints),
  growthWeight: Number(category.growthWeight),
  isActive: Boolean(category.isActive),
  sortOrder: Number(category.sortOrder),
});

export const useTenantAchievementCategories = ({
  includeInactive = false,
  enabled = true,
} = {}) =>
  useQuery({
    queryKey: [
      ...QUERY_KEYS.TENANT.ACHIEVEMENT_CATEGORIES,
      { includeInactive },
    ],
    queryFn: async () => {
      const response = await axiosInstance.get(
        `${API_ENDPOINTS.SCHOOL.ACHIEVEMENT_CATEGORIES}?includeInactive=${includeInactive}`,
      );
      const payload = selectPayload(response.data);
      return Array.isArray(payload?.items)
        ? payload.items.map(projectCategory)
        : [];
    },
    enabled,
    retry: (failureCount, error) =>
      ![401, 403, 404].includes(statusOf(error)) && failureCount < 2,
  });

export const useSubmitTenantAchievement = () => {
  const queryClient = useQueryClient();
  const idempotencyKeys = useRef(null);
  if (!idempotencyKeys.current) {
    idempotencyKeys.current = createIdempotencyKeyManager();
  }

  return useMutation({
    mutationFn: async (payload) => {
      const key = idempotencyKeys.current.get(
        getTenantAchievementFingerprint(payload),
      );
      const response = await axiosInstance.post(
        API_ENDPOINTS.SCHOOL.ACHIEVEMENTS,
        payload,
        idempotencyRequestConfig(key),
      );
      const result = selectPayload(response.data);
      return {
        achievement: projectTenantAchievement(result.achievement),
        idempotentReplay: Boolean(result.idempotentReplay),
      };
    },
    onSuccess: () => {
      idempotencyKeys.current.reset();
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.TENANT.ACHIEVEMENT_VERIFICATION,
      });
    },
    gcTime: 0,
  });
};

export const useReviewTenantAchievement = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ achievementId, payload }) => {
      const response = await axiosInstance.patch(
        API_ENDPOINTS.SCHOOL.ACHIEVEMENT_REVIEW(achievementId),
        payload,
      );
      const result = selectPayload(response.data);
      return {
        achievement: projectTenantAchievement(result.achievement),
        idempotentReplay: Boolean(result.idempotentReplay),
      };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.TENANT.ACHIEVEMENT_VERIFICATION,
      });
    },
    gcTime: 0,
  });
};
