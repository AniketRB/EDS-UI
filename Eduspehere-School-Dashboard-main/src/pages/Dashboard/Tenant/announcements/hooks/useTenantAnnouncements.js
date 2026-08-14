import axiosInstance from "@/core/axios";
import { API_ENDPOINTS, QUERY_KEYS } from "@/utils/api.constants";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useRef } from "react";
import {
  createIdempotencyKeyManager,
  idempotencyRequestConfig,
} from "../../../SystemAdmin/Schools/utils/idempotency.utils";
import {
  buildTenantAnnouncementSearchParams,
  getTenantAnnouncementFingerprint,
  projectTenantAnnouncement,
} from "../utils/tenantAnnouncements.utils";

const selectPayload = (response) => response?.data ?? response;
const getStatus = (error) => Number(error?.response?.status ?? 0);

const selectAnnouncementList = (response) => {
  const payload = selectPayload(response);
  return {
    items: Array.isArray(payload?.items)
      ? payload.items.map(projectTenantAnnouncement)
      : [],
    pagination: payload?.pagination,
  };
};

export const useTenantAnnouncements = (filters) =>
  useQuery({
    queryKey: [...QUERY_KEYS.TENANT.ANNOUNCEMENTS, filters],
    queryFn: async () => {
      const query = buildTenantAnnouncementSearchParams(filters);
      const response = await axiosInstance.get(
        `${API_ENDPOINTS.SCHOOL.ANNOUNCEMENTS}?${query}`
      );
      return selectAnnouncementList(response.data);
    },
    placeholderData: keepPreviousData,
    retry: (failureCount, error) =>
      ![401, 403].includes(getStatus(error)) && failureCount < 2,
    gcTime: 0,
  });

export const useTenantAnnouncementClassSections = (enabled) =>
  useQuery({
    queryKey: [...QUERY_KEYS.TENANT.ACADEMIC_SETUP, "announcement-options"],
    queryFn: async () => {
      const response = await axiosInstance.get(
        API_ENDPOINTS.SCHOOL.ACADEMIC_SETUP
      );
      const payload = selectPayload(response.data);
      return (payload?.classSections ?? [])
        .filter((item) => item.isActive !== false)
        .map((item) => ({
          id: item.id,
          displayName: item.displayName,
          academicYearName: item.academicYear?.name ?? "Academic year unavailable",
        }));
    },
    enabled,
    staleTime: 30_000,
    gcTime: 0,
  });

export const usePublishTenantAnnouncement = () => {
  const queryClient = useQueryClient();
  const idempotencyKeys = useRef(null);
  if (!idempotencyKeys.current) {
    idempotencyKeys.current = createIdempotencyKeyManager();
  }

  return useMutation({
    mutationFn: async (payload) => {
      const key = idempotencyKeys.current.get(
        getTenantAnnouncementFingerprint(payload)
      );
      const response = await axiosInstance.post(
        API_ENDPOINTS.SCHOOL.ANNOUNCEMENTS,
        payload,
        idempotencyRequestConfig(key)
      );
      const result = selectPayload(response.data);
      return {
        id: result?.announcement?.id,
        target: result?.announcement?.target,
        recipientCount: Number(result?.announcement?.recipientCount ?? 0),
        idempotentReplay: Boolean(result?.idempotentReplay),
      };
    },
    onSuccess: () => {
      idempotencyKeys.current.reset();
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.TENANT.ANNOUNCEMENTS,
      });
    },
    gcTime: 0,
  });
};
