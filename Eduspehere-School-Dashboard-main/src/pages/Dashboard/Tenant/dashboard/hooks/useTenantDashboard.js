import axiosInstance from "@/core/axios";
import { API_ENDPOINTS, QUERY_KEYS } from "@/utils/api.constants";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { buildTenantGrowthRecalculationPayload } from "../../growth/utils/tenantGrowth.utils";
import {
  projectTenantAdminDashboard,
  projectTenantTeacherDashboard,
  tenantDashboardModes,
} from "../utils/tenantDashboard.utils";

const selectPayload = (response) => response?.data ?? response;
const statusOf = (error) => Number(error?.response?.status ?? 0);

export const useTenantRoleDashboard = (mode) =>
  useQuery({
    queryKey:
      mode === tenantDashboardModes.TEACHER
        ? QUERY_KEYS.TENANT.TEACHER_DASHBOARD
        : QUERY_KEYS.TENANT.ADMIN_DASHBOARD,
    queryFn: async () => {
      const teacher = mode === tenantDashboardModes.TEACHER;
      const response = await axiosInstance.get(
        teacher
          ? API_ENDPOINTS.SCHOOL.TEACHER_DASHBOARD
          : API_ENDPOINTS.SCHOOL.ADMIN_DASHBOARD,
      );
      const payload = selectPayload(response.data);
      return teacher
        ? projectTenantTeacherDashboard(payload)
        : projectTenantAdminDashboard(payload);
    },
    enabled: Boolean(mode),
    staleTime: 20_000,
    gcTime: 0,
    retry: (failureCount, error) =>
      ![401, 403, 404].includes(statusOf(error)) && failureCount < 2,
  });

export const useRecalculateTenantGrowthCycle = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ cycleId, values }) => {
      const response = await axiosInstance.post(
        API_ENDPOINTS.SCHOOL.GROWTH_CYCLE_RECALCULATE(cycleId),
        buildTenantGrowthRecalculationPayload(values),
      );
      return selectPayload(response.data);
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: QUERY_KEYS.TENANT.ADMIN_DASHBOARD,
        }),
        queryClient.invalidateQueries({
          queryKey: QUERY_KEYS.TENANT.ADMIN_GROWTH,
        }),
        queryClient.invalidateQueries({
          queryKey: QUERY_KEYS.TENANT.TEACHER_DASHBOARD,
        }),
        queryClient.invalidateQueries({
          queryKey: QUERY_KEYS.TENANT.TEACHER_GROWTH_ROOT,
        }),
      ]),
    gcTime: 0,
  });
};
