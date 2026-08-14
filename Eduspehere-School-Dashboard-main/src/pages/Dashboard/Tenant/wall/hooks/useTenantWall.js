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
  buildTenantWallConsentSearchParams,
  buildTenantWallPostSearchParams,
  getTenantWallPostFingerprint,
  projectTenantWallConsent,
  projectTenantWallPost,
} from "../utils/tenantWall.utils";

const selectPayload = (response) => response?.data ?? response;
const statusOf = (error) => Number(error?.response?.status ?? 0);
const retryQuery = (failureCount, error) =>
  ![401, 403, 404, 409].includes(statusOf(error)) && failureCount < 2;

export const useTenantWallPosts = (filters, enabled = true) =>
  useQuery({
    queryKey: [...QUERY_KEYS.TENANT.WALL_POSTS, filters],
    queryFn: async () => {
      const query = buildTenantWallPostSearchParams(filters);
      const response = await axiosInstance.get(
        `${API_ENDPOINTS.SCHOOL.WALL}?${query}`,
      );
      const payload = selectPayload(response.data);
      return {
        visibility: payload?.visibility,
        items: Array.isArray(payload?.items)
          ? payload.items.map(projectTenantWallPost)
          : [],
        pagination: payload?.pagination,
      };
    },
    enabled,
    placeholderData: keepPreviousData,
    gcTime: 0,
    retry: retryQuery,
  });

export const useCreateTenantWallPost = () => {
  const queryClient = useQueryClient();
  const idempotencyKeys = useRef(null);
  if (!idempotencyKeys.current) {
    idempotencyKeys.current = createIdempotencyKeyManager();
  }

  return useMutation({
    mutationFn: async (payload) => {
      const key = idempotencyKeys.current.get(
        getTenantWallPostFingerprint(payload),
      );
      const response = await axiosInstance.post(
        API_ENDPOINTS.SCHOOL.WALL,
        payload,
        idempotencyRequestConfig(key),
      );
      const result = selectPayload(response.data);
      return {
        post: projectTenantWallPost(result.post),
        idempotentReplay: Boolean(result.idempotentReplay),
      };
    },
    onSuccess: () => {
      idempotencyKeys.current.reset();
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.TENANT.WALL_POSTS });
    },
    gcTime: 0,
  });
};

export const useReviseTenantWallPost = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ postId, payload }) => {
      const response = await axiosInstance.patch(
        API_ENDPOINTS.SCHOOL.WALL_POST(postId),
        payload,
      );
      return projectTenantWallPost(selectPayload(response.data));
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.TENANT.WALL_POSTS });
    },
    gcTime: 0,
  });
};

export const useReviewTenantWallPost = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ postId, payload }) => {
      const response = await axiosInstance.patch(
        API_ENDPOINTS.SCHOOL.WALL_REVIEW(postId),
        payload,
      );
      const result = selectPayload(response.data);
      return {
        post: projectTenantWallPost(result.post),
        idempotentReplay: Boolean(result.idempotentReplay),
      };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.TENANT.WALL_POSTS });
    },
    gcTime: 0,
  });
};

export const usePromoteTenantClassWallPost = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (postId) => {
      const response = await axiosInstance.post(
        API_ENDPOINTS.SCHOOL.WALL_PROMOTE_SCHOOL(postId),
      );
      const result = selectPayload(response.data);
      return {
        post: projectTenantWallPost(result.post),
        idempotentReplay: Boolean(result.idempotentReplay),
      };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.TENANT.WALL_POSTS });
    },
    gcTime: 0,
  });
};

export const useTenantWallConsents = (filters, enabled = true) =>
  useQuery({
    queryKey: [...QUERY_KEYS.TENANT.WALL_CONSENTS, filters],
    queryFn: async () => {
      const query = buildTenantWallConsentSearchParams(filters);
      const response = await axiosInstance.get(
        `${API_ENDPOINTS.SCHOOL.WALL_CONSENTS}?${query}`,
      );
      const payload = selectPayload(response.data);
      return {
        items: Array.isArray(payload?.items)
          ? payload.items.map(projectTenantWallConsent)
          : [],
        pagination: payload?.pagination,
      };
    },
    enabled,
    placeholderData: keepPreviousData,
    gcTime: 0,
    retry: retryQuery,
  });

export const useCreateTenantWallConsent = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload) => {
      const response = await axiosInstance.post(
        API_ENDPOINTS.SCHOOL.WALL_CONSENTS,
        payload,
      );
      return {
        consent: projectTenantWallConsent(selectPayload(response.data)),
      };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.TENANT.WALL_CONSENTS,
      });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.TENANT.WALL_POSTS });
    },
    gcTime: 0,
  });
};

export const useRevokeTenantWallConsent = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (consentId) => {
      const response = await axiosInstance.patch(
        API_ENDPOINTS.SCHOOL.WALL_CONSENT_REVOKE(consentId),
      );
      const result = selectPayload(response.data);
      return {
        consent: projectTenantWallConsent(result.consent),
        archivedPostCount: Number(result.archivedPostCount ?? 0),
        idempotentReplay: Boolean(result.idempotentReplay),
      };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.TENANT.WALL_CONSENTS,
      });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.TENANT.WALL_POSTS });
    },
    gcTime: 0,
  });
};

export const useTenantWallOverdueScan = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const response = await axiosInstance.post(
        API_ENDPOINTS.SCHOOL.WALL_OVERDUE_SCAN,
      );
      return selectPayload(response.data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.TENANT.WALL_POSTS });
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.TENANT.WALL_CONSENTS,
      });
    },
    gcTime: 0,
  });
};

export const useToggleTenantWallPublicFeed = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload) => {
      const response = await axiosInstance.patch(
        API_ENDPOINTS.SCHOOL.PROFILE,
        payload,
      );
      const result = selectPayload(response.data);
      return {
        publicWallEnabled: Boolean(result?.school?.publicWallEnabled),
      };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.TENANT.CONTEXT });
    },
    gcTime: 0,
  });
};
