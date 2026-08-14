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
  buildTenantSparkActivitySearchParams,
  buildTenantSparkModerationSearchParams,
  buildTenantSparkPromptSearchParams,
  buildTenantSparkWallSearchParams,
  getTenantSparkPromptFingerprint,
  projectTenantSparkModerationItem,
  projectTenantSparkActivity,
  projectTenantSparkPrompt,
  projectTenantSparkWallPayload,
  projectTenantSparkWallSelection,
} from "../utils/tenantSpark.utils";

const selectPayload = (response) => response?.data ?? response;
const statusOf = (error) => Number(error?.response?.status ?? 0);
const retryQuery = (failureCount, error) =>
  ![401, 403, 404].includes(statusOf(error)) && failureCount < 2;

export const useTenantSparkPrompts = (filters, enabled = true) =>
  useQuery({
    queryKey: [...QUERY_KEYS.TENANT.SPARK_PROMPTS, filters],
    queryFn: async () => {
      const query = buildTenantSparkPromptSearchParams(filters);
      const response = await axiosInstance.get(
        `${API_ENDPOINTS.SCHOOL.SPARK_PROMPTS}?${query}`,
      );
      const payload = selectPayload(response.data);
      return {
        items: Array.isArray(payload?.items)
          ? payload.items.map(projectTenantSparkPrompt)
          : [],
        pagination: payload?.pagination,
      };
    },
    enabled,
    placeholderData: keepPreviousData,
    gcTime: 0,
    retry: retryQuery,
  });

export const useTenantSparkAudienceClasses = (enabled = true) =>
  useQuery({
    queryKey: [...QUERY_KEYS.TENANT.ACADEMIC_SETUP, "spark-audience"],
    queryFn: async () => {
      const response = await axiosInstance.get(
        API_ENDPOINTS.SCHOOL.ACADEMIC_SETUP,
      );
      const payload = selectPayload(response.data);
      return (payload?.classSections ?? [])
        .filter((item) => item.isActive !== false)
        .map((item) => ({
          id: item.id,
          displayName: item.displayName,
          academicYearName:
            item.academicYear?.name ?? "Academic year unavailable",
        }));
    },
    enabled,
    staleTime: 30_000,
    gcTime: 0,
    retry: retryQuery,
  });

const buildLibrarySearchParams = (filters) =>
  new URLSearchParams({
    page: String(filters.page),
    limit: String(filters.limit),
    status: filters.status,
    type: filters.type,
    search: filters.search.trim(),
  });

export const useTenantSparkLibrary = (filters, enabled = true) =>
  useQuery({
    queryKey: [...QUERY_KEYS.TENANT.SPARK_LIBRARY, filters],
    queryFn: async () => {
      const response = await axiosInstance.get(
        `${API_ENDPOINTS.SCHOOL.SPARK_LIBRARY}?${buildLibrarySearchParams(filters)}`,
      );
      const payload = selectPayload(response.data);
      return {
        items: Array.isArray(payload?.items) ? payload.items : [],
        pagination: payload?.pagination,
      };
    },
    enabled,
    placeholderData: keepPreviousData,
    gcTime: 0,
    retry: retryQuery,
  });

const useLibraryMutation = (mutationFn, { refreshPrompts = false } = {}) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.TENANT.SPARK_LIBRARY,
      });
      if (refreshPrompts) {
        queryClient.invalidateQueries({
          queryKey: QUERY_KEYS.TENANT.SPARK_PROMPTS,
        });
      }
    },
    gcTime: 0,
  });
};

export const useImportTenantSparkLibrary = () =>
  useLibraryMutation(async (payload) => {
    const response = await axiosInstance.post(
      API_ENDPOINTS.SCHOOL.SPARK_LIBRARY_IMPORT,
      payload,
    );
    return selectPayload(response.data);
  });

export const useGenerateTenantSparkLibrary = () =>
  useLibraryMutation(async (payload) => {
    const response = await axiosInstance.post(
      API_ENDPOINTS.SCHOOL.SPARK_LIBRARY_GENERATE,
      payload,
    );
    return selectPayload(response.data);
  });

export const useUpdateTenantSparkLibraryItem = () =>
  useLibraryMutation(async ({ itemId, payload }) => {
    const response = await axiosInstance.patch(
      API_ENDPOINTS.SCHOOL.SPARK_LIBRARY_ITEM(itemId),
      payload,
    );
    return selectPayload(response.data);
  });

export const useUpdateTenantSparkLibraryStatus = () =>
  useLibraryMutation(async (payload) => {
    const response = await axiosInstance.patch(
      API_ENDPOINTS.SCHOOL.SPARK_LIBRARY_STATUS,
      payload,
    );
    return selectPayload(response.data);
  });

export const useScheduleTenantSparkLibrary = () =>
  useLibraryMutation(
    async (payload) => {
      const response = await axiosInstance.post(
        API_ENDPOINTS.SCHOOL.SPARK_LIBRARY_SCHEDULE,
        payload,
      );
      return selectPayload(response.data);
    },
    { refreshPrompts: true },
  );

export const useTenantSparkPromptActivity = (promptId, filters) =>
  useQuery({
    queryKey: [...QUERY_KEYS.TENANT.SPARK_PROMPT_ACTIVITY(promptId), filters],
    queryFn: async () => {
      const query = buildTenantSparkActivitySearchParams(filters);
      const response = await axiosInstance.get(
        `${API_ENDPOINTS.SCHOOL.SPARK_PROMPT_ACTIVITY(promptId)}?${query}`,
      );
      return projectTenantSparkActivity(selectPayload(response.data));
    },
    enabled: Boolean(promptId),
    placeholderData: keepPreviousData,
    gcTime: 0,
    retry: retryQuery,
  });

export const useCreateTenantSparkPrompt = () => {
  const queryClient = useQueryClient();
  const idempotencyKeys = useRef(null);
  if (!idempotencyKeys.current) {
    idempotencyKeys.current = createIdempotencyKeyManager();
  }

  return useMutation({
    mutationFn: async (payload) => {
      const key = idempotencyKeys.current.get(
        getTenantSparkPromptFingerprint(payload),
      );
      const response = await axiosInstance.post(
        API_ENDPOINTS.SCHOOL.SPARK_PROMPTS,
        payload,
        idempotencyRequestConfig(key),
      );
      const result = selectPayload(response.data);
      return {
        prompt: projectTenantSparkPrompt(result.prompt),
        idempotentReplay: Boolean(result.idempotentReplay),
      };
    },
    onSuccess: () => {
      idempotencyKeys.current.reset();
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.TENANT.SPARK_PROMPTS,
      });
    },
    gcTime: 0,
  });
};

export const useTenantSparkModeration = (filters, enabled = true) =>
  useQuery({
    queryKey: [...QUERY_KEYS.TENANT.SPARK_MODERATION, filters],
    queryFn: async () => {
      const query = buildTenantSparkModerationSearchParams(filters);
      const response = await axiosInstance.get(
        `${API_ENDPOINTS.SCHOOL.SPARK_MODERATION}?${query}`,
      );
      const payload = selectPayload(response.data);
      return {
        items: Array.isArray(payload?.items)
          ? payload.items.map(projectTenantSparkModerationItem)
          : [],
        pagination: payload?.pagination,
      };
    },
    enabled,
    placeholderData: keepPreviousData,
    gcTime: 0,
    retry: retryQuery,
  });

export const useModerateTenantSparkResponse = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ responseId, payload }) => {
      const response = await axiosInstance.patch(
        API_ENDPOINTS.SCHOOL.SPARK_RESPONSE_MODERATION(responseId),
        payload,
      );
      const result = selectPayload(response.data);
      return {
        response: projectTenantSparkModerationItem(result.response),
        idempotentReplay: Boolean(result.idempotentReplay),
      };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.TENANT.SPARK_MODERATION,
      });
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.TENANT.SPARK_WALL_SELECTION,
      });
    },
    gcTime: 0,
  });
};

export const useTenantSparkWallSelection = (filters, enabled = true) =>
  useQuery({
    queryKey: [...QUERY_KEYS.TENANT.SPARK_WALL_SELECTION, filters],
    queryFn: async () => {
      const query = buildTenantSparkWallSearchParams(filters);
      const response = await axiosInstance.get(
        `${API_ENDPOINTS.SCHOOL.SPARK_WALL_SELECTION}?${query}`,
      );
      return projectTenantSparkWallPayload(selectPayload(response.data));
    },
    enabled: enabled && Boolean(filters.classSectionId && filters.weekStart),
    placeholderData: keepPreviousData,
    gcTime: 0,
    retry: retryQuery,
  });

export const useSaveTenantSparkWallSelection = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload) => {
      const response = await axiosInstance.put(
        API_ENDPOINTS.SCHOOL.SPARK_WALL_SELECTION,
        payload,
      );
      return projectTenantSparkWallSelection(selectPayload(response.data));
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.TENANT.SPARK_WALL_SELECTION,
      });
    },
    gcTime: 0,
  });
};

export const useLockTenantSparkWallSelection = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (selectionId) => {
      const response = await axiosInstance.post(
        API_ENDPOINTS.SCHOOL.SPARK_WALL_SELECTION_LOCK(selectionId),
      );
      const result = selectPayload(response.data);
      return {
        selection: projectTenantSparkWallSelection(result.selection),
        idempotentReplay: Boolean(result.idempotentReplay),
      };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.TENANT.SPARK_WALL_SELECTION,
      });
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.TENANT.SPARK_MODERATION,
      });
    },
    gcTime: 0,
  });
};

export const useTenantSparkFallbackScan = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const response = await axiosInstance.post(
        API_ENDPOINTS.SCHOOL.SPARK_FALLBACK_SCAN,
      );
      const result = selectPayload(response.data);
      return {
        examinedGroupCount: Number(result?.examinedGroupCount ?? 0),
        createdCount: Number(result?.createdCount ?? 0),
        skippedCount: Number(result?.skippedCount ?? 0),
      };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.TENANT.SPARK_WALL_SELECTION,
      });
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.TENANT.SPARK_MODERATION,
      });
    },
    gcTime: 0,
  });
};
