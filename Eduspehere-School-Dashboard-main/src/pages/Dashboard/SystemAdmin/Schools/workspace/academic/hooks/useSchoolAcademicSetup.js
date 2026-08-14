import { handleGetRequest, handlePatchRequest, handlePostRequest } from "@/api/common.api";
import { API_ENDPOINTS, QUERY_KEYS } from "@/utils/api.constants";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

const selectPayload = (response) => response?.data ?? response;

const academicSetupQueryKey = (schoolId, tenantMode) =>
  tenantMode
    ? QUERY_KEYS.TENANT.ACADEMIC_SETUP
    : QUERY_KEYS.SYSTEM_ADMIN.SCHOOL_ACADEMIC_SETUP(schoolId);

const academicSetupEndpoint = (schoolId, resource, tenantMode) =>
  tenantMode
    ? resource
      ? API_ENDPOINTS.SCHOOL.ACADEMIC_SETUP_RESOURCE(resource)
      : API_ENDPOINTS.SCHOOL.ACADEMIC_SETUP
    : resource
      ? API_ENDPOINTS.ONBOARDING.SCHOOL_ACADEMIC_SETUP_RESOURCE(
          schoolId,
          resource
        )
      : API_ENDPOINTS.ONBOARDING.SCHOOL_ACADEMIC_SETUP(schoolId);

export const useSchoolAcademicSetup = (
  schoolId,
  { tenantMode = false } = {}
) =>
  useQuery({
    queryKey: academicSetupQueryKey(schoolId, tenantMode),
    queryFn: () =>
      handleGetRequest(academicSetupEndpoint(schoolId, null, tenantMode)),
    select: selectPayload,
    enabled: tenantMode || Boolean(schoolId),
  });

export const useCreateAcademicSetupResource = (
  schoolId,
  resource,
  { tenantMode = false } = {}
) => {
  const queryClient = useQueryClient();
  const queryKey = academicSetupQueryKey(schoolId, tenantMode);

  return useMutation({
    mutationFn: (payload) =>
      handlePostRequest(
        academicSetupEndpoint(schoolId, resource, tenantMode),
        payload
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey,
      });
      if (!tenantMode) {
        queryClient.invalidateQueries({
          queryKey: QUERY_KEYS.SYSTEM_ADMIN.SCHOOL(schoolId),
        });
      }
    },
  });
};

export const useUpdateAcademicYear = (
  schoolId,
  academicYearId,
  { tenantMode = false } = {}
) => {
  const queryClient = useQueryClient();
  const queryKey = academicSetupQueryKey(schoolId, tenantMode);

  return useMutation({
    mutationFn: (payload) =>
      handlePatchRequest(
        tenantMode
          ? API_ENDPOINTS.SCHOOL.ACADEMIC_YEAR(academicYearId)
          : API_ENDPOINTS.ONBOARDING.SCHOOL_ACADEMIC_YEAR(schoolId, academicYearId),
        payload
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      if (!tenantMode) {
        queryClient.invalidateQueries({
          queryKey: QUERY_KEYS.SYSTEM_ADMIN.SCHOOL(schoolId),
        });
      }
    },
  });
};
