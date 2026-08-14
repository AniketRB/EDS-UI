import { handleGetRequest } from "@/api/common.api";
import { API_ENDPOINTS, QUERY_KEYS } from "@/utils/api.constants";
import { useQuery } from "@tanstack/react-query";
import { normalizeTenantStudentProfile } from "../utils/tenantStudentProfile.utils";

export const useTenantStudentProfile = (studentUserId, enabled = true) =>
  useQuery({
    queryKey: QUERY_KEYS.TENANT.STUDENT_PROFILE(studentUserId),
    queryFn: () =>
      handleGetRequest(API_ENDPOINTS.SCHOOL.STUDENT_PROFILE(studentUserId)),
    select: (response) =>
      normalizeTenantStudentProfile(response?.data ?? response),
    enabled: enabled && Boolean(studentUserId),
    retry: false,
    staleTime: 30 * 1000,
  });
