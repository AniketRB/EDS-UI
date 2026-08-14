import axiosInstance from "@/core/axios";
import { API_ENDPOINTS, QUERY_KEYS } from "@/utils/api.constants";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { buildTenantTimetableSearchParams } from "../utils/tenantTimetable.utils";

const selectPayload = (response) => response?.data ?? response;
const statusOf = (error) => Number(error?.response?.status ?? 0);

export const useTenantTimetablePeriods = (filters) =>
  useQuery({
    queryKey: [...QUERY_KEYS.TENANT.TIMETABLE_PERIODS, filters],
    queryFn: async () => {
      const query = buildTenantTimetableSearchParams(filters);
      const response = await axiosInstance.get(
        `${API_ENDPOINTS.SCHOOL.TIMETABLE_PERIODS}?${query}`,
      );
      return selectPayload(response.data);
    },
    placeholderData: keepPreviousData,
    gcTime: 0,
    retry: (failureCount, error) =>
      ![401, 403].includes(statusOf(error)) && failureCount < 2,
  });

export const useCreateTenantTimetablePeriod = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload) => {
      const response = await axiosInstance.post(
        API_ENDPOINTS.SCHOOL.TIMETABLE_PERIODS,
        payload,
      );
      return selectPayload(response.data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.TENANT.TIMETABLE_PERIODS,
      });
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.TENANT.PLANNER_TIMETABLE,
      });
    },
    gcTime: 0,
  });
};

export const useArchiveTenantTimetablePeriod = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (periodId) => {
      const response = await axiosInstance.patch(
        API_ENDPOINTS.SCHOOL.TIMETABLE_PERIOD_ARCHIVE(periodId),
      );
      return selectPayload(response.data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.TENANT.TIMETABLE_PERIODS,
      });
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.TENANT.PLANNER_TIMETABLE,
      });
    },
    gcTime: 0,
  });
};
