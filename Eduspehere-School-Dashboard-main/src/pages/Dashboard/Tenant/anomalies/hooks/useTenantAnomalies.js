import axiosInstance from "@/core/axios";
import { API_ENDPOINTS, QUERY_KEYS } from "@/utils/api.constants";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  buildTenantAnomalyResolutionPayload,
  buildTenantAnomalySearchParams,
  normalizeTenantAnomalyPagination,
  projectTenantAnomaly,
} from "../utils/tenantAnomalies.utils";

const selectPayload = (response) => response?.data ?? response;
const statusOf = (error) => Number(error?.response?.status ?? 0);
const retryRead = (failureCount, error) =>
  ![401, 403, 404].includes(statusOf(error)) && failureCount < 2;

export const useTenantAnomalies = (filters, enabled) =>
  useQuery({
    queryKey: QUERY_KEYS.TENANT.ANOMALIES(filters),
    queryFn: async () => {
      const query = buildTenantAnomalySearchParams(filters);
      const response = await axiosInstance.get(
        `${API_ENDPOINTS.SCHOOL.ADMIN_ANOMALIES}?${query}`,
      );
      const payload = selectPayload(response.data);
      return {
        items: Array.isArray(payload?.items)
          ? payload.items.map(projectTenantAnomaly)
          : [],
        pagination: normalizeTenantAnomalyPagination(
          payload?.pagination,
          filters,
        ),
      };
    },
    enabled,
    placeholderData: keepPreviousData,
    gcTime: 0,
    retry: retryRead,
  });

export const useTenantAnomalyDetail = (anomalyId, enabled) =>
  useQuery({
    queryKey: QUERY_KEYS.TENANT.ANOMALY(anomalyId),
    queryFn: async () => {
      const response = await axiosInstance.get(
        API_ENDPOINTS.SCHOOL.ADMIN_ANOMALY(anomalyId),
      );
      return projectTenantAnomaly(selectPayload(response.data));
    },
    enabled: enabled && Boolean(anomalyId),
    gcTime: 0,
    retry: retryRead,
  });

export const useResolveTenantAnomaly = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ anomalyId, values }) => {
      const response = await axiosInstance.patch(
        API_ENDPOINTS.SCHOOL.ADMIN_ANOMALY_RESOLVE(anomalyId),
        buildTenantAnomalyResolutionPayload(values),
      );
      const payload = selectPayload(response.data);
      return {
        anomaly: projectTenantAnomaly(payload?.anomaly),
        replay: Boolean(payload?.replay),
      };
    },
    onSuccess: (result) =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: QUERY_KEYS.TENANT.ANOMALIES_ROOT,
        }),
        queryClient.setQueryData(
          QUERY_KEYS.TENANT.ANOMALY(result.anomaly.id),
          result.anomaly,
        ),
        queryClient.invalidateQueries({
          queryKey: QUERY_KEYS.TENANT.ADMIN_DASHBOARD,
        }),
      ]),
    gcTime: 0,
  });
};
