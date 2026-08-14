import axiosInstance from "@/core/axios";
import { API_ENDPOINTS, QUERY_KEYS } from "@/utils/api.constants";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { buildTenantQuizSearchParams } from "../utils/tenantQuizzes.utils";

const selectPayload = (response) => response?.data ?? response;
const statusOf = (error) => Number(error?.response?.status ?? 0);

export const useTenantQuizzes = (filters) =>
  useQuery({
    queryKey: [...QUERY_KEYS.TENANT.TEACHER_QUIZZES, filters],
    queryFn: async () => {
      const query = buildTenantQuizSearchParams(filters);
      const response = await axiosInstance.get(
        `${API_ENDPOINTS.SCHOOL.TEACHER_QUIZZES}?${query}`,
      );
      const payload = selectPayload(response.data);
      return {
        items: Array.isArray(payload?.items) ? payload.items : [],
        pagination: payload?.pagination,
      };
    },
    placeholderData: keepPreviousData,
    gcTime: 0,
    retry: (failureCount, error) =>
      ![401, 403].includes(statusOf(error)) && failureCount < 2,
  });

export const useCreateTenantQuiz = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload) => {
      const response = await axiosInstance.post(
        API_ENDPOINTS.SCHOOL.TEACHER_QUIZZES,
        payload,
      );
      return selectPayload(response.data);
    },
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.TENANT.TEACHER_QUIZZES,
      }),
    gcTime: 0,
  });
};

export const useUpdateTenantQuiz = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ quizId, payload }) => {
      const response = await axiosInstance.patch(
        API_ENDPOINTS.SCHOOL.TEACHER_QUIZ(quizId),
        payload,
      );
      return selectPayload(response.data);
    },
    onSuccess: (_result, variables) => {
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.TENANT.TEACHER_QUIZZES,
      });
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.TENANT.TEACHER_QUIZ_ANALYTICS(variables.quizId),
      });
    },
    gcTime: 0,
  });
};

export const useDuplicateTenantQuiz = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ quizId, expectedUpdatedAt }) => {
      const response = await axiosInstance.post(
        API_ENDPOINTS.SCHOOL.TEACHER_QUIZ_DUPLICATE(quizId),
        { expectedUpdatedAt },
      );
      return selectPayload(response.data);
    },
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.TENANT.TEACHER_QUIZZES,
      }),
    gcTime: 0,
  });
};

export const useGenerateTenantQuizQuestion = () =>
  useMutation({
    mutationFn: async (generation) => {
      const response = await axiosInstance.post(
        API_ENDPOINTS.SCHOOL.TEACHER_QUIZ_GENERATE_QUESTION,
        { generation },
      );
      return selectPayload(response.data);
    },
    gcTime: 0,
  });

export const useTenantQuizAction = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ quizId, action }) => {
      const endpoint =
        action === "PUBLISH"
          ? API_ENDPOINTS.SCHOOL.TEACHER_QUIZ_PUBLISH(quizId)
          : action === "ARCHIVE"
            ? API_ENDPOINTS.SCHOOL.TEACHER_QUIZ_ARCHIVE(quizId)
            : API_ENDPOINTS.SCHOOL.TEACHER_QUIZ_REMINDERS(quizId);
      const response =
        action === "REMIND"
          ? await axiosInstance.post(endpoint)
          : await axiosInstance.patch(endpoint);
      return selectPayload(response.data);
    },
    onSuccess: (_result, variables) => {
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.TENANT.TEACHER_QUIZZES,
      });
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.TENANT.TEACHER_QUIZ_ANALYTICS(variables.quizId),
      });
    },
    gcTime: 0,
  });
};

export const useTenantQuizAnalytics = (quizId, enabled = true) =>
  useQuery({
    queryKey: QUERY_KEYS.TENANT.TEACHER_QUIZ_ANALYTICS(quizId),
    queryFn: async () => {
      const response = await axiosInstance.get(
        API_ENDPOINTS.SCHOOL.TEACHER_QUIZ_ANALYTICS(quizId),
      );
      return selectPayload(response.data);
    },
    enabled: enabled && Boolean(quizId),
    gcTime: 0,
    retry: (failureCount, error) =>
      ![401, 403, 404].includes(statusOf(error)) && failureCount < 2,
  });
