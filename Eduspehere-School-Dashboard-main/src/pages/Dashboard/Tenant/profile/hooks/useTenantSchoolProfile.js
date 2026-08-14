import { handlePatchRequest } from "@/api/common.api";
import { API_ENDPOINTS, QUERY_KEYS } from "@/utils/api.constants";
import { useMutation, useQueryClient } from "@tanstack/react-query";

const selectPayload = (response) => response?.data ?? response;

const selectEditableProfile = (response) => {
  const school = selectPayload(response)?.school ?? {};
  return {
    school: Object.fromEntries(
      [
        "name",
        "board",
        "type",
        "category",
        "website",
        "contactEmail",
        "contactPhone",
        "region",
        "timezone",
        "defaultLanguage",
      ].map((key) => [key, school[key] ?? null])
    ),
  };
};

export const useUpdateTenantSchoolProfile = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload) =>
      selectEditableProfile(
        await handlePatchRequest(API_ENDPOINTS.SCHOOL.PROFILE, payload)
      ),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.TENANT.CONTEXT }),
    gcTime: 0,
  });
};
