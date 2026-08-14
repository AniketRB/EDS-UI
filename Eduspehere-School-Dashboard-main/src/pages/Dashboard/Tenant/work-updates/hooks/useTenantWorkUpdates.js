import axiosInstance from "@/core/axios";
import { API_ENDPOINTS, QUERY_KEYS } from "@/utils/api.constants";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { buildTenantWorkUpdateSearchParams } from "../utils/tenantWorkUpdates.utils";

const selectPayload = (response) => response?.data ?? response;
const getStatus = (error) => Number(error?.response?.status ?? 0);

export const useTenantWorkUpdates = (filters, mode) =>
  useQuery({
    queryKey: [...QUERY_KEYS.TENANT.WORK_UPDATES, mode, filters],
    queryFn: async () => {
      const query = buildTenantWorkUpdateSearchParams(filters, mode);
      const response = await axiosInstance.get(
        `${API_ENDPOINTS.SCHOOL.WORK_UPDATES}?${query}`
      );
      return response.data;
    },
    select: selectPayload,
    placeholderData: keepPreviousData,
    retry: (failureCount, error) =>
      ![401, 403].includes(getStatus(error)) && failureCount < 2,
    gcTime: 0,
  });

const useSaveWorkUpdate = (method) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ workUpdateId, payload }) => {
      const endpoint = workUpdateId
        ? API_ENDPOINTS.SCHOOL.WORK_UPDATE(workUpdateId)
        : API_ENDPOINTS.SCHOOL.WORK_UPDATES;
      const response = await axiosInstance.request({
        url: endpoint,
        method,
        data: payload,
      });
      const result = selectPayload(response.data);
      return { id: result?.id ?? workUpdateId };
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.TENANT.WORK_UPDATES }),
    gcTime: 0,
  });
};

export const useCreateTenantWorkUpdate = () => useSaveWorkUpdate("post");
export const useUpdateTenantWorkUpdate = () => useSaveWorkUpdate("patch");
