import axiosInstance from "@/core/axios";
import { API_ENDPOINTS, QUERY_KEYS } from "@/utils/api.constants";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

const selectPayload = (response) => response?.data ?? response;
const statusOf = (error) => Number(error?.response?.status ?? 0);
const retryQuery = (failureCount, error) =>
  ![401, 403, 404].includes(statusOf(error)) && failureCount < 2;

export const useTenantMediaVault = (enabled = true, kind = "") =>
  useQuery({
    queryKey: [...QUERY_KEYS.TENANT.MEDIA_VAULT, kind || "ALL"],
    queryFn: async () => {
      const response = await axiosInstance.get(
        `${API_ENDPOINTS.SCHOOL.MEDIA_VAULT}?page=1&limit=100${kind ? `&kind=${kind}` : ""}`,
      );
      const payload = selectPayload(response.data);
      return {
        items: Array.isArray(payload?.items) ? payload.items : [],
        pagination: payload?.pagination,
      };
    },
    enabled,
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
    retry: retryQuery,
  });

export const useUploadTenantMedia = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (file) => {
      const body = new FormData();
      body.append("file", file);
      const response = await axiosInstance.post(
        API_ENDPOINTS.SCHOOL.MEDIA_VAULT,
        body,
      );
      return selectPayload(response.data);
    },
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.TENANT.MEDIA_VAULT,
      }),
    gcTime: 0,
  });
};
