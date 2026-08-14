import axiosInstance from "@/core/axios";
import { API_ENDPOINTS, QUERY_KEYS } from "@/utils/api.constants";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

const selectPayload = (response) => response?.data ?? response;
const statusOf = (error) => Number(error?.response?.status ?? 0);

export const useTenantTeachingContext = (enabled = true) =>
  useQuery({
    queryKey: QUERY_KEYS.TENANT.TEACHING_CONTEXT,
    queryFn: async () => {
      const response = await axiosInstance.get(
        API_ENDPOINTS.SCHOOL.TEACHING_CONTEXT,
      );
      const payload = selectPayload(response.data);
      return {
        classes: Array.isArray(payload?.classes) ? payload.classes : [],
      };
    },
    enabled,
    staleTime: 30_000,
    gcTime: 0,
    retry: (failureCount, error) =>
      ![401, 403].includes(statusOf(error)) && failureCount < 2,
  });

export const useTenantTeachingClassStudents = (
  classSectionId,
  filters,
  enabled = true,
) =>
  useQuery({
    queryKey: [
      ...QUERY_KEYS.TENANT.TEACHING_CLASS_STUDENTS(classSectionId),
      filters,
    ],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: String(filters.page),
        limit: String(filters.limit),
      });
      if (filters.search?.trim()) params.set("search", filters.search.trim());
      const response = await axiosInstance.get(
        `${API_ENDPOINTS.SCHOOL.TEACHING_CLASS_STUDENTS(classSectionId)}?${params}`,
      );
      return selectPayload(response.data);
    },
    enabled: enabled && Boolean(classSectionId),
    placeholderData: keepPreviousData,
    staleTime: 15_000,
    gcTime: 0,
    retry: (failureCount, error) =>
      ![401, 403, 404].includes(statusOf(error)) && failureCount < 2,
  });
