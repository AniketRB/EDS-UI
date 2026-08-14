import axiosInstance from "@/core/axios";
import { API_ENDPOINTS, QUERY_KEYS } from "@/utils/api.constants";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { buildTenantNotificationSearchParams } from "../utils/tenantNotifications.utils";
import { buildTenantSentNoticeSearchParams } from "../utils/tenantSentNotices.utils";

const selectPayload = (response) => response?.data ?? response;
const getStatus = (error) => Number(error?.response?.status ?? 0);

export const useTenantNotifications = (filters) =>
  useQuery({
    queryKey: [...QUERY_KEYS.TENANT.NOTIFICATIONS, filters],
    queryFn: async () => {
      const query = buildTenantNotificationSearchParams(filters);
      const response = await axiosInstance.get(
        `${API_ENDPOINTS.SCHOOL.NOTIFICATIONS}?${query}`,
      );
      return response.data;
    },
    select: selectPayload,
    placeholderData: keepPreviousData,
    retry: (failureCount, error) =>
      ![401, 403].includes(getStatus(error)) && failureCount < 2,
    gcTime: 0,
  });

export const useTenantSentNotices = (
  filters,
  enabled = true,
  cacheScope = "current",
) =>
  useQuery({
    queryKey: [...QUERY_KEYS.TENANT.SENT_TEACHER_NOTICES, cacheScope, filters],
    queryFn: async () => {
      const query = buildTenantSentNoticeSearchParams(filters);
      const response = await axiosInstance.get(
        `${API_ENDPOINTS.SCHOOL.SENT_TEACHER_NOTICES}?${query}`,
      );
      return response.data;
    },
    select: selectPayload,
    placeholderData: keepPreviousData,
    retry: (failureCount, error) =>
      ![401, 403].includes(getStatus(error)) && failureCount < 2,
    gcTime: 0,
    enabled,
  });

const useNotificationAction = (endpoint) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (variables) => {
      const response = await axiosInstance.patch(endpoint(variables));
      return selectPayload(response.data);
    },
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.TENANT.NOTIFICATIONS,
      }),
  });
};

export const useMarkTenantNotificationRead = () =>
  useNotificationAction(({ recipientId }) =>
    API_ENDPOINTS.SCHOOL.NOTIFICATION_READ(recipientId),
  );

export const useAcknowledgeTenantNotification = () =>
  useNotificationAction(({ recipientId }) =>
    API_ENDPOINTS.SCHOOL.NOTIFICATION_ACKNOWLEDGE(recipientId),
  );

export const useMarkAllTenantNotificationsRead = () =>
  useNotificationAction(() => API_ENDPOINTS.SCHOOL.NOTIFICATIONS_READ_ALL);
