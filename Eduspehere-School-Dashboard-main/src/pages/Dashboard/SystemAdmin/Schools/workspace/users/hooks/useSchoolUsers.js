import { handleGetRequest, handlePostRequest } from "@/api/common.api";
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
} from "../../../utils/idempotency.utils";

const selectPayload = (response) => response?.data ?? response;

const buildSchoolUsersUrl = (schoolId, { page, limit, search, kind, status }) => {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });

  if (search?.trim()) params.set("search", search.trim());
  if (kind && kind !== "ALL") params.set("kind", kind);
  if (status && status !== "ALL") params.set("status", status);

  return `${API_ENDPOINTS.ONBOARDING.SCHOOL_USERS(schoolId)}?${params.toString()}`;
};

export const useSchoolUsers = (schoolId, filters) =>
  useQuery({
    queryKey: [
      ...QUERY_KEYS.SYSTEM_ADMIN.SCHOOL_USERS(schoolId),
      filters,
    ],
    queryFn: () => handleGetRequest(buildSchoolUsersUrl(schoolId, filters)),
    select: selectPayload,
    placeholderData: keepPreviousData,
    enabled: Boolean(schoolId),
  });

export const useInviteSchoolUser = (schoolId) => {
  const queryClient = useQueryClient();
  const idempotencyKeys = useRef(null);
  if (!idempotencyKeys.current) {
    idempotencyKeys.current = createIdempotencyKeyManager();
  }

  return useMutation({
    mutationFn: (payload) => {
      const user = payload.user;
      const fingerprint = JSON.stringify({
        fullName: user.fullName.trim(),
        email: user.email.trim().toLowerCase(),
        kind: user.kind,
      });
      const idempotencyKey = idempotencyKeys.current.get(fingerprint);

      return handlePostRequest(
        API_ENDPOINTS.ONBOARDING.SCHOOL_USERS(schoolId),
        payload,
        idempotencyRequestConfig(idempotencyKey)
      );
    },
    onSuccess: () => {
      idempotencyKeys.current.reset();
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.SYSTEM_ADMIN.SCHOOL_USERS(schoolId),
      });
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.SYSTEM_ADMIN.SCHOOL(schoolId),
      });
    },
  });
};
