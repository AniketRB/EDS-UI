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
} from "../../../SystemAdmin/Schools/utils/idempotency.utils";
import { getTenantInvitationFingerprint } from "../utils/tenantUsers.utils";

const selectPayload = (response) => response?.data ?? response;

const buildTenantUsersUrl = ({ page, limit, search, kind, status }) => {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (search?.trim()) params.set("search", search.trim());
  if (kind && kind !== "ALL") params.set("kind", kind);
  if (status && status !== "ALL") params.set("status", status);
  return `${API_ENDPOINTS.SCHOOL.USERS}?${params.toString()}`;
};

export const useTenantUsers = (filters) =>
  useQuery({
    queryKey: [...QUERY_KEYS.TENANT.USERS, filters],
    queryFn: () => handleGetRequest(buildTenantUsersUrl(filters)),
    select: selectPayload,
    placeholderData: keepPreviousData,
  });

export const useInviteTenantUser = () => {
  const queryClient = useQueryClient();
  const idempotencyKeys = useRef(null);
  if (!idempotencyKeys.current) {
    idempotencyKeys.current = createIdempotencyKeyManager();
  }

  return useMutation({
    mutationFn: (payload) => {
      const key = idempotencyKeys.current.get(
        getTenantInvitationFingerprint(payload),
      );
      return handlePostRequest(
        API_ENDPOINTS.SCHOOL.USERS,
        payload,
        idempotencyRequestConfig(key),
      );
    },
    onSuccess: () => {
      idempotencyKeys.current.reset();
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.TENANT.USERS });
    },
  });
};

export const useBulkInviteTenantUsers = () => {
  const queryClient = useQueryClient();
  const idempotencyKeys = useRef(null);
  if (!idempotencyKeys.current) {
    idempotencyKeys.current = createIdempotencyKeyManager();
  }

  return useMutation({
    mutationFn: (payload) => {
      const key = idempotencyKeys.current.get(JSON.stringify(payload.import));
      return handlePostRequest(
        API_ENDPOINTS.SCHOOL.USERS_BULK,
        payload,
        idempotencyRequestConfig(key),
      );
    },
    onSuccess: () => {
      idempotencyKeys.current.reset();
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.TENANT.USERS });
    },
  });
};

const refreshUsers = (queryClient) =>
  queryClient.invalidateQueries({ queryKey: QUERY_KEYS.TENANT.USERS });

export const useImportStudents = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (students) =>
      handlePostRequest(API_ENDPOINTS.SCHOOL.STUDENTS_IMPORT, { students }),
    onSuccess: () => refreshUsers(queryClient),
  });
};

export const useIssueStudentCredentials = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (studentUserIds) =>
      handlePostRequest(API_ENDPOINTS.SCHOOL.STUDENT_CREDENTIALS_ISSUE, {
        studentUserIds,
      }),
    onSuccess: () => refreshUsers(queryClient),
  });
};

export const useRotateStudentCredential = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ studentUserId, reason }) =>
      handlePostRequest(
        API_ENDPOINTS.SCHOOL.STUDENT_CREDENTIALS_ROTATE(studentUserId),
        { reason },
      ),
    onSuccess: () => refreshUsers(queryClient),
  });
};
