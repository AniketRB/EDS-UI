import axiosInstance from "@/core/axios";
import { API_ENDPOINTS, QUERY_KEYS } from "@/utils/api.constants";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  buildTenantGrowthAlertPayload,
  buildTenantGrowthCycleCreatePayload,
  buildTenantGrowthCycleReasonPayload,
  buildTenantGrowthObservationPayload,
  buildTenantGrowthStudentSearchParams,
  normalizeTenantGrowthPagination,
  projectTenantAdminGrowth,
  projectTenantGrowthCycle,
  projectTenantGrowthClass,
  projectTenantGrowthStudent,
  projectTenantTeacherGrowthDetail,
  projectTenantTeacherGrowthInsights,
} from "../utils/tenantGrowth.utils";

const selectPayload = (response) => response?.data ?? response;
const statusOf = (error) => Number(error?.response?.status ?? 0);
const retryRead = (failureCount, error) =>
  ![401, 403, 404].includes(statusOf(error)) && failureCount < 2;

export const useTenantTeacherGrowthClasses = (enabled) =>
  useQuery({
    queryKey: QUERY_KEYS.TENANT.TEACHER_GROWTH_CLASSES,
    queryFn: async () => {
      const response = await axiosInstance.get(
        API_ENDPOINTS.SCHOOL.TEACHER_GROWTH_CLASSES,
      );
      const payload = selectPayload(response.data);
      return Array.isArray(payload?.items)
        ? payload.items.map(projectTenantGrowthClass)
        : [];
    },
    enabled,
    staleTime: 20_000,
    gcTime: 0,
    retry: retryRead,
  });

export const useTenantTeacherGrowthStudents = (
  classSectionId,
  filters,
  enabled,
) =>
  useQuery({
    queryKey: QUERY_KEYS.TENANT.TEACHER_GROWTH_STUDENTS(
      classSectionId,
      filters,
    ),
    queryFn: async () => {
      const query = buildTenantGrowthStudentSearchParams(filters);
      const response = await axiosInstance.get(
        `${API_ENDPOINTS.SCHOOL.TEACHER_GROWTH_STUDENTS(classSectionId)}?${query}`,
      );
      const payload = selectPayload(response.data);
      return {
        class: projectTenantGrowthClass(payload?.class),
        filter: payload?.filter ?? filters.filter,
        insights: projectTenantTeacherGrowthInsights(payload?.insights),
        items: Array.isArray(payload?.items)
          ? payload.items.map(projectTenantGrowthStudent)
          : [],
        pagination: normalizeTenantGrowthPagination(
          payload?.pagination,
          filters,
        ),
      };
    },
    enabled: enabled && Boolean(classSectionId),
    placeholderData: keepPreviousData,
    gcTime: 0,
    retry: retryRead,
  });

export const useTenantTeacherGrowthStudentDetail = (studentId, enabled) =>
  useQuery({
    queryKey: QUERY_KEYS.TENANT.TEACHER_GROWTH_STUDENT(studentId),
    queryFn: async () => {
      const response = await axiosInstance.get(
        API_ENDPOINTS.SCHOOL.TEACHER_GROWTH_STUDENT(studentId),
      );
      return projectTenantTeacherGrowthDetail(selectPayload(response.data));
    },
    enabled: enabled && Boolean(studentId),
    gcTime: 0,
    retry: retryRead,
  });

export const useTenantAdminGrowth = (enabled) =>
  useQuery({
    queryKey: QUERY_KEYS.TENANT.ADMIN_GROWTH,
    queryFn: async () => {
      const response = await axiosInstance.get(
        API_ENDPOINTS.SCHOOL.ADMIN_GROWTH,
      );
      return projectTenantAdminGrowth(selectPayload(response.data));
    },
    enabled,
    staleTime: 20_000,
    gcTime: 0,
    retry: retryRead,
  });

export const useTenantGrowthCycles = (enabled, academicYearId = "") =>
  useQuery({
    queryKey: [...QUERY_KEYS.TENANT.GROWTH_CYCLES, academicYearId || "ALL"],
    queryFn: async () => {
      const response = await axiosInstance.get(
        API_ENDPOINTS.SCHOOL.GROWTH_CYCLES,
        academicYearId ? { params: { academicYearId } } : undefined,
      );
      const payload = selectPayload(response.data);
      return Array.isArray(payload?.items)
        ? payload.items.map(projectTenantGrowthCycle)
        : [];
    },
    enabled,
    staleTime: 15_000,
    gcTime: 0,
    retry: retryRead,
  });

const invalidateGrowthCycleData = (queryClient) =>
  Promise.all([
    queryClient.invalidateQueries({
      queryKey: QUERY_KEYS.TENANT.GROWTH_CYCLES,
    }),
    queryClient.invalidateQueries({
      queryKey: QUERY_KEYS.TENANT.ADMIN_GROWTH,
    }),
    queryClient.invalidateQueries({
      queryKey: QUERY_KEYS.TENANT.ADMIN_DASHBOARD,
    }),
    queryClient.invalidateQueries({
      queryKey: QUERY_KEYS.TENANT.TEACHER_GROWTH_ROOT,
    }),
  ]);

export const useCreateTenantGrowthCycle = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (values) => {
      const response = await axiosInstance.post(
        API_ENDPOINTS.SCHOOL.GROWTH_CYCLES,
        buildTenantGrowthCycleCreatePayload(values),
      );
      return projectTenantGrowthCycle(selectPayload(response.data));
    },
    onSuccess: () => invalidateGrowthCycleData(queryClient),
    gcTime: 0,
  });
};

const growthCycleActionEndpoint = (cycleId, action) => {
  if (action === "OPEN") return API_ENDPOINTS.SCHOOL.GROWTH_CYCLE_OPEN(cycleId);
  if (action === "FREEZE")
    return API_ENDPOINTS.SCHOOL.GROWTH_CYCLE_FREEZE(cycleId);
  if (action === "LOCK") return API_ENDPOINTS.SCHOOL.GROWTH_CYCLE_LOCK(cycleId);
  return API_ENDPOINTS.SCHOOL.GROWTH_CYCLE_RECALCULATE(cycleId);
};

export const useTenantGrowthCycleAction = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ cycleId, action, values }) => {
      const endpoint = growthCycleActionEndpoint(cycleId, action);
      const payload = buildTenantGrowthCycleReasonPayload(values);
      const response =
        action === "RECALCULATE"
          ? await axiosInstance.post(endpoint, payload)
          : await axiosInstance.patch(endpoint, payload);
      return selectPayload(response.data);
    },
    onSuccess: () => invalidateGrowthCycleData(queryClient),
    gcTime: 0,
  });
};

export const useTenantGrowthObservationTags = (enabled) =>
  useQuery({
    queryKey: QUERY_KEYS.TENANT.GROWTH_OBSERVATION_TAGS,
    queryFn: async () => {
      const response = await axiosInstance.get(
        API_ENDPOINTS.SCHOOL.GROWTH_OBSERVATION_TAGS,
      );
      const payload = selectPayload(response.data);
      return Array.isArray(payload?.items)
        ? payload.items.map((tag) => ({
            id: tag.id,
            type: tag.type,
            label: tag.label,
            slug: tag.slug,
          }))
        : [];
    },
    enabled,
    staleTime: 60_000,
    gcTime: 0,
    retry: retryRead,
  });

export const useCreateTenantGrowthObservation = (
  studentId,
  studentUserId = null,
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (values) => {
      const response = await axiosInstance.post(
        API_ENDPOINTS.SCHOOL.GROWTH_OBSERVATIONS,
        buildTenantGrowthObservationPayload({ ...values, studentId }),
      );
      return selectPayload(response.data);
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: QUERY_KEYS.TENANT.TEACHER_GROWTH_STUDENT(studentId),
        }),
        ...(studentUserId
          ? [
              queryClient.invalidateQueries({
                queryKey: QUERY_KEYS.TENANT.STUDENT_PROFILE(studentUserId),
              }),
            ]
          : []),
        queryClient.invalidateQueries({
          queryKey: QUERY_KEYS.TENANT.TEACHER_GROWTH_ROOT,
        }),
        queryClient.invalidateQueries({
          queryKey: QUERY_KEYS.TENANT.TEACHER_DASHBOARD,
        }),
        queryClient.invalidateQueries({
          queryKey: QUERY_KEYS.TENANT.ADMIN_DASHBOARD,
        }),
        queryClient.invalidateQueries({
          queryKey: QUERY_KEYS.TENANT.ANOMALIES_ROOT,
        }),
      ]),
    gcTime: 0,
  });
};

export const useAlertTenantClassTeacher = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ studentId, values }) => {
      const response = await axiosInstance.post(
        API_ENDPOINTS.SCHOOL.ADMIN_GROWTH_ALERT_CLASS_TEACHER(studentId),
        buildTenantGrowthAlertPayload(values),
      );
      return selectPayload(response.data);
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: QUERY_KEYS.TENANT.ADMIN_GROWTH,
        }),
        queryClient.invalidateQueries({
          queryKey: QUERY_KEYS.TENANT.ADMIN_DASHBOARD,
        }),
      ]),
    gcTime: 0,
  });
};
