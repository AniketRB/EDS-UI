import axiosInstance from "@/core/axios";
import { API_ENDPOINTS, QUERY_KEYS } from "@/utils/api.constants";
import { useQuery } from "@tanstack/react-query";
import { getTenantContextErrorStatus } from "../utils/tenantContext.utils";

const selectPayload = (response) => response?.data ?? response;

export const useTenantContext = (enabled = true, viewingAsSessionId = null) =>
  useQuery({
    queryKey: [
      ...QUERY_KEYS.TENANT.CONTEXT,
      viewingAsSessionId ? `viewing-as:${viewingAsSessionId}` : "self",
    ],
    queryFn: async () => {
      const response = await axiosInstance.get(API_ENDPOINTS.SCHOOL.CONTEXT);
      return response.data;
    },
    select: selectPayload,
    enabled,
    retry: (failureCount, error) =>
      ![401, 403].includes(getTenantContextErrorStatus(error)) && failureCount < 2,
    staleTime: 30_000,
  });
