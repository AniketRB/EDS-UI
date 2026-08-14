import axiosInstance from "@/core/axios";
import { API_ENDPOINTS, QUERY_KEYS } from "@/utils/api.constants";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

const selectPayload = (response) => response?.data ?? response;

export const academicRelationshipResources = Object.freeze({
  teacherAssignments: "teacherAssignments",
  subjectTeacherMappings: "subjectTeacherMappings",
  enrollments: "enrollments",
  enrollmentMovements: "enrollmentMovements",
});

const relationshipEndpoint = (resource) => {
  const endpoints = {
    [academicRelationshipResources.teacherAssignments]:
      API_ENDPOINTS.SCHOOL.TEACHER_ASSIGNMENTS,
    [academicRelationshipResources.subjectTeacherMappings]:
      API_ENDPOINTS.SCHOOL.SUBJECT_TEACHER_MAPPINGS,
    [academicRelationshipResources.enrollments]:
      API_ENDPOINTS.SCHOOL.ENROLLMENTS,
    [academicRelationshipResources.enrollmentMovements]:
      API_ENDPOINTS.SCHOOL.ENROLLMENT_MOVEMENTS,
  };
  return endpoints[resource];
};

export const useTenantClassRelationships = (classSectionId) =>
  useQuery({
    queryKey: QUERY_KEYS.TENANT.ACADEMIC_RELATIONSHIPS(classSectionId),
    queryFn: async () => {
      const response = await axiosInstance.get(
        API_ENDPOINTS.SCHOOL.ACADEMIC_RELATIONSHIPS(classSectionId)
      );
      return response.data;
    },
    select: selectPayload,
    enabled: Boolean(classSectionId),
    gcTime: 0,
  });

export const useTenantRelationshipUsers = (kind, enabled) =>
  useQuery({
    queryKey: [...QUERY_KEYS.TENANT.USERS, "academic-relationship-options", kind],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: "1",
        limit: "100",
        kind,
      });
      const response = await axiosInstance.get(
        `${API_ENDPOINTS.SCHOOL.USERS}?${params.toString()}`
      );
      return response.data;
    },
    select: selectPayload,
    enabled,
    staleTime: 30_000,
    gcTime: 0,
  });

export const useCreateTenantAcademicRelationship = (
  resource,
  classSectionId
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload) => {
      const response = await axiosInstance.post(
        relationshipEndpoint(resource),
        payload
      );
      return { saved: Boolean(selectPayload(response.data)) };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.TENANT.ACADEMIC_RELATIONSHIPS(classSectionId),
      });
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.TENANT.ACADEMIC_SETUP,
      });
    },
    gcTime: 0,
  });
};
