import axiosInstance from "@/core/axios";
import { API_ENDPOINTS, QUERY_KEYS } from "@/utils/api.constants";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  buildTenantEchoFeedSearchParams,
  buildTenantEchoClassFeedSearchParams,
  buildTenantEchoModerationSearchParams,
  projectTenantEchoFeedItem,
  projectTenantEchoModerationItem,
} from "../utils/tenantEcho.utils";

const selectPayload = (response) => response?.data ?? response;
const statusOf = (error) => Number(error?.response?.status ?? 0);

export const useTenantEchoFeed = (filters) =>
  useQuery({
    queryKey: [...QUERY_KEYS.TENANT.ECHO_FEED, filters],
    queryFn: async () => {
      const query = buildTenantEchoFeedSearchParams(filters);
      const response = await axiosInstance.get(
        `${API_ENDPOINTS.SCHOOL.ECHO_FEED}?${query}`,
      );
      const payload = selectPayload(response.data);
      return {
        items: Array.isArray(payload?.items)
          ? payload.items.map(projectTenantEchoFeedItem)
          : [],
        pagination: payload?.pagination,
      };
    },
    placeholderData: keepPreviousData,
    gcTime: 0,
    retry: (failureCount, error) =>
      ![401, 403, 409].includes(statusOf(error)) && failureCount < 2,
  });

export const useTenantEchoClassFeed = (filters, enabled = true) =>
  useQuery({
    queryKey: [...QUERY_KEYS.TENANT.ECHO_CLASS_FEED, filters],
    queryFn: async () => {
      const query = buildTenantEchoClassFeedSearchParams(filters);
      const response = await axiosInstance.get(
        `${API_ENDPOINTS.SCHOOL.ECHO_CLASS_FEED}?${query}`,
      );
      const payload = selectPayload(response.data);
      return {
        items: Array.isArray(payload?.items)
          ? payload.items.map(projectTenantEchoFeedItem)
          : [],
        pagination: payload?.pagination,
      };
    },
    enabled,
    placeholderData: keepPreviousData,
    gcTime: 0,
    retry: (failureCount, error) =>
      ![401, 403, 404, 409].includes(statusOf(error)) && failureCount < 2,
  });

export const useTenantEchoSchoolModeration = (filters, enabled = true) =>
  useQuery({
    queryKey: [...QUERY_KEYS.TENANT.ECHO_SCHOOL_MODERATION, filters],
    queryFn: async () => {
      const query = buildTenantEchoFeedSearchParams(filters);
      const response = await axiosInstance.get(
        `${API_ENDPOINTS.SCHOOL.ECHO_SCHOOL_MODERATION}?${query}`,
      );
      const payload = selectPayload(response.data);
      return {
        items: Array.isArray(payload?.items)
          ? payload.items.map(projectTenantEchoModerationItem)
          : [],
        pagination: payload?.pagination,
      };
    },
    enabled,
    placeholderData: keepPreviousData,
    gcTime: 0,
    retry: (failureCount, error) =>
      ![401, 403, 409].includes(statusOf(error)) && failureCount < 2,
  });

export const useTenantEchoModeration = (filters, enabled = true) =>
  useQuery({
    queryKey: [...QUERY_KEYS.TENANT.ECHO_MODERATION, filters],
    queryFn: async () => {
      const query = buildTenantEchoModerationSearchParams(filters);
      const response = await axiosInstance.get(
        `${API_ENDPOINTS.SCHOOL.ECHO_MODERATION}?${query}`,
      );
      const payload = selectPayload(response.data);
      return {
        items: Array.isArray(payload?.items)
          ? payload.items.map(projectTenantEchoModerationItem)
          : [],
        pagination: payload?.pagination,
      };
    },
    enabled,
    placeholderData: keepPreviousData,
    gcTime: 0,
    retry: (failureCount, error) =>
      ![401, 403, 404, 409].includes(statusOf(error)) && failureCount < 2,
  });

export const useModerateTenantEcho = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ echoId, payload }) => {
      const response = await axiosInstance.patch(
        API_ENDPOINTS.SCHOOL.ECHO_MODERATE(echoId),
        payload,
      );
      return selectPayload(response.data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.TENANT.ECHO_MODERATION,
      });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.TENANT.ECHO_FEED });
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.TENANT.ECHO_CLASS_FEED,
      });
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.TENANT.ECHO_SCHOOL_MODERATION,
      });
    },
    gcTime: 0,
  });
};

export const usePublishTenantEchoToSchool = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (echoId) => {
      const response = await axiosInstance.patch(
        API_ENDPOINTS.SCHOOL.ECHO_PUBLISH_SCHOOL(echoId),
      );
      return selectPayload(response.data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.TENANT.ECHO_SCHOOL_MODERATION,
      });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.TENANT.ECHO_FEED });
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.TENANT.ECHO_CLASS_FEED,
      });
    },
    gcTime: 0,
  });
};

export const useScanTenantEchoOverdue = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const response = await axiosInstance.post(
        API_ENDPOINTS.SCHOOL.ECHO_OVERDUE_SCAN,
      );
      return selectPayload(response.data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.TENANT.ECHO_MODERATION,
      });
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.TENANT.NOTIFICATIONS,
      });
    },
    gcTime: 0,
  });
};
