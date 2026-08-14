import axiosInstance from "@/core/axios";
import { API_ENDPOINTS, QUERY_KEYS } from "@/utils/api.constants";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  buildTenantHomeworkSearchParams,
  buildTenantResourceSearchParams,
  projectTenantResource,
} from "../utils/tenantResources.utils";

const selectPayload = (response) => response?.data ?? response;
const statusOf = (error) => Number(error?.response?.status ?? 0);

export const useTenantResources = (filters) =>
  useQuery({
    queryKey: [...QUERY_KEYS.TENANT.RESOURCES, filters],
    queryFn: async () => {
      const query = buildTenantResourceSearchParams(filters);
      const response = await axiosInstance.get(
        `${API_ENDPOINTS.SCHOOL.RESOURCES}?${query}`,
      );
      const payload = selectPayload(response.data);
      return {
        visibility: payload?.visibility,
        items: Array.isArray(payload?.items)
          ? payload.items.map(projectTenantResource)
          : [],
        pagination: payload?.pagination,
      };
    },
    placeholderData: keepPreviousData,
    gcTime: 0,
    retry: (failureCount, error) =>
      ![401, 403].includes(statusOf(error)) && failureCount < 2,
  });

export const useCreateTenantResource = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload) => {
      const response = await axiosInstance.post(
        API_ENDPOINTS.SCHOOL.RESOURCES,
        payload,
      );
      return projectTenantResource(selectPayload(response.data));
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.TENANT.RESOURCES }),
    gcTime: 0,
  });
};

export const useArchiveTenantResource = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (resourceId) => {
      const response = await axiosInstance.patch(
        API_ENDPOINTS.SCHOOL.RESOURCE_ARCHIVE(resourceId),
      );
      return selectPayload(response.data);
    },
    onSuccess: (_result, resourceId) => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.TENANT.RESOURCES });
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.TENANT.HOMEWORK_SUBMISSIONS(resourceId),
      });
    },
    gcTime: 0,
  });
};

export const useSendTenantResourceReminder = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (resourceId) => {
      const response = await axiosInstance.post(
        API_ENDPOINTS.SCHOOL.RESOURCE_REMINDER(resourceId),
      );
      return selectPayload(response.data);
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.TENANT.RESOURCES }),
    gcTime: 0,
  });
};

export const useTenantHomeworkSubmissions = (
  resourceId,
  filters,
  enabled = true,
) =>
  useQuery({
    queryKey: [...QUERY_KEYS.TENANT.HOMEWORK_SUBMISSIONS(resourceId), filters],
    queryFn: async () => {
      const query = buildTenantHomeworkSearchParams(filters);
      const response = await axiosInstance.get(
        `${API_ENDPOINTS.SCHOOL.HOMEWORK_SUBMISSIONS(resourceId)}?${query}`,
      );
      return selectPayload(response.data);
    },
    enabled: enabled && Boolean(resourceId),
    placeholderData: keepPreviousData,
    gcTime: 0,
    retry: (failureCount, error) =>
      ![401, 403, 404].includes(statusOf(error)) && failureCount < 2,
  });

export const useReviewTenantHomework = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ resourceId, submissionId, payload }) => {
      const response = await axiosInstance.patch(
        API_ENDPOINTS.SCHOOL.HOMEWORK_SUBMISSION_REVIEW(
          resourceId,
          submissionId,
        ),
        payload,
      );
      return selectPayload(response.data);
    },
    onSuccess: (_result, variables) => {
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.TENANT.HOMEWORK_SUBMISSIONS(variables.resourceId),
      });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.TENANT.RESOURCES });
    },
    gcTime: 0,
  });
};
