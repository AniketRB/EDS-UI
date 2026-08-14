import { handleGetRequest, handlePatchRequest } from "@/api/common.api";
import { API_ENDPOINTS, QUERY_KEYS } from "@/utils/api.constants";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

const selectPayload = (response) => response?.data ?? response;

const configurationQueryKey = (schoolId, tenantMode) =>
  tenantMode
    ? QUERY_KEYS.TENANT.CONFIGURATION
    : QUERY_KEYS.SYSTEM_ADMIN.SCHOOL_CONFIGURATION(schoolId);

const configurationEndpoint = (schoolId, tenantMode) =>
  tenantMode
    ? API_ENDPOINTS.SCHOOL.CONFIGURATION
    : API_ENDPOINTS.ONBOARDING.SCHOOL_CONFIGURATION(schoolId);

export const useSchoolConfiguration = (
  schoolId,
  { tenantMode = false } = {}
) =>
  useQuery({
    queryKey: configurationQueryKey(schoolId, tenantMode),
    queryFn: () =>
      handleGetRequest(configurationEndpoint(schoolId, tenantMode)),
    select: selectPayload,
    enabled: tenantMode || Boolean(schoolId),
  });

export const useUpdateSchoolConfiguration = (
  schoolId,
  { tenantMode = false } = {}
) => {
  const queryClient = useQueryClient();
  const queryKey = configurationQueryKey(schoolId, tenantMode);

  return useMutation({
    mutationFn: (payload) =>
      handlePatchRequest(
        configurationEndpoint(schoolId, tenantMode),
        payload
      ),
    onSuccess: (response) => {
      queryClient.setQueryData(queryKey, selectPayload(response));
      if (tenantMode) {
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.TENANT.CONTEXT });
      } else {
        queryClient.invalidateQueries({
          queryKey: QUERY_KEYS.SYSTEM_ADMIN.SCHOOL(schoolId),
        });
      }
    },
  });
};
