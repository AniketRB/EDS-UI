import axiosInstance from "@/core/axios";
import { API_ENDPOINTS, QUERY_KEYS } from "@/utils/api.constants";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { buildTenantDropSearchParams } from "../utils/tenantDrop.utils";

const selectPayload = (response) => response?.data ?? response;
const getErrorStatus = (error) => Number(error?.response?.status ?? 0);

export const useTenantDropSubmissions = (filters) =>
  useQuery({
    queryKey: [...QUERY_KEYS.TENANT.DROP_SUBMISSIONS, filters],
    queryFn: async () => {
      const query = buildTenantDropSearchParams(filters);
      const response = await axiosInstance.get(
        `${API_ENDPOINTS.SCHOOL.DROP_SUBMISSIONS}?${query}`,
      );
      return response.data;
    },
    select: selectPayload,
    placeholderData: keepPreviousData,
    retry: (failureCount, error) =>
      ![401, 403].includes(getErrorStatus(error)) && failureCount < 2,
    gcTime: 0,
  });

export const useTenantDropSubmission = (submissionId) =>
  useQuery({
    queryKey: QUERY_KEYS.TENANT.DROP_SUBMISSION(submissionId),
    queryFn: async () => {
      const response = await axiosInstance.get(
        API_ENDPOINTS.SCHOOL.DROP_SUBMISSION(submissionId),
      );
      return selectPayload(response.data);
    },
    enabled: Boolean(submissionId),
    retry: (failureCount, error) =>
      ![401, 403, 404].includes(getErrorStatus(error)) && failureCount < 2,
    gcTime: 0,
  });

export const useUpdateTenantDrop = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ submissionId, update }) => {
      await axiosInstance.patch(
        API_ENDPOINTS.SCHOOL.DROP_SUBMISSION(submissionId),
        update,
      );
      // Do not retain the backend submission payload in the mutation cache.
      return { submissionId, status: update.status };
    },
    onSuccess: (_result, variables) => {
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.TENANT.DROP_SUBMISSIONS,
      });
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.TENANT.DROP_SUBMISSION(variables.submissionId),
      });
    },
    gcTime: 0,
  });
};
