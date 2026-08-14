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
  buildTenantPlannerSearchParams,
  getTenantPlannerFingerprint,
} from "../utils/tenantPlanner.utils";

const selectPayload = (response) => response?.data ?? response;
const statusOf = (error) => Number(error?.response?.status ?? 0);

export const useTenantPlannerEvents = (filters) =>
  useQuery({
    queryKey: [...QUERY_KEYS.TENANT.PLANNER, filters],
    queryFn: async () => {
      const query = buildTenantPlannerSearchParams(filters);
      const response = await axiosInstance.get(
        `${API_ENDPOINTS.SCHOOL.PLANNER}?${query}`,
      );
      return selectPayload(response.data);
    },
    placeholderData: keepPreviousData,
    gcTime: 0,
    retry: (failureCount, error) =>
      ![401, 403].includes(statusOf(error)) && failureCount < 2,
  });

export const useTenantTeacherTimetable = () =>
  useQuery({
    queryKey: QUERY_KEYS.TENANT.PLANNER_TIMETABLE,
    queryFn: async () => {
      const response = await axiosInstance.get(
        API_ENDPOINTS.SCHOOL.PLANNER_TIMETABLE,
      );
      const payload = selectPayload(response.data);
      return {
        timezone: payload?.timezone,
        days: Array.isArray(payload?.days) ? payload.days : [],
      };
    },
    staleTime: 30_000,
    gcTime: 0,
    retry: (failureCount, error) =>
      ![401, 403].includes(statusOf(error)) && failureCount < 2,
  });

export const useCreateTenantPlannerEvent = () => {
  const queryClient = useQueryClient();
  const idempotencyKeys = useRef(null);
  if (!idempotencyKeys.current) {
    idempotencyKeys.current = createIdempotencyKeyManager();
  }

  return useMutation({
    mutationFn: async (payload) => {
      const key = idempotencyKeys.current.get(
        getTenantPlannerFingerprint(payload),
      );
      const response = await axiosInstance.post(
        API_ENDPOINTS.SCHOOL.PLANNER,
        payload,
        idempotencyRequestConfig(key),
      );
      return selectPayload(response.data);
    },
    onSuccess: () => {
      idempotencyKeys.current.reset();
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.TENANT.PLANNER });
    },
    gcTime: 0,
  });
};
