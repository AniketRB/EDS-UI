import axiosInstance from "@/core/axios";
import { API_ENDPOINTS, QUERY_KEYS } from "@/utils/api.constants";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  buildTenantStaffActivitySearchParams,
  projectTenantStaffActivity,
} from "../utils/tenantStaffActivity.utils";

const selectPayload = (response) => response?.data ?? response;
const statusOf = (error) => Number(error?.response?.status ?? 0);

export const useTenantStaffActivity = (filters, enabled) =>
  useQuery({
    queryKey: QUERY_KEYS.TENANT.STAFF_ACTIVITY(filters),
    queryFn: async () => {
      const query = buildTenantStaffActivitySearchParams(filters);
      const response = await axiosInstance.get(
        `${API_ENDPOINTS.SCHOOL.ADMIN_STAFF_ACTIVITY}?${query}`,
      );
      return projectTenantStaffActivity(selectPayload(response.data), filters);
    },
    enabled,
    placeholderData: keepPreviousData,
    gcTime: 0,
    retry: (failureCount, error) =>
      ![401, 403, 404].includes(statusOf(error)) && failureCount < 2,
  });
