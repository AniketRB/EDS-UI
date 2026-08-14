import {
  handleGetRequest,
  handlePostRequest,
  handlePutRequest,
} from "@/api/common.api";
import { API_ENDPOINTS, QUERY_KEYS } from "@/utils/api.constants";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

const selectPayload = (response) => response?.data ?? response;
const accessQueryKey = (userId) => QUERY_KEYS.TENANT.RBAC_USER_ACCESS(userId);
const accessQueryRoot = ["tenant-rbac-user-access"];

export const useTenantRbacRoles = () =>
  useQuery({
    queryKey: QUERY_KEYS.TENANT.RBAC_ROLES,
    queryFn: () =>
      handleGetRequest(`${API_ENDPOINTS.SCHOOL.RBAC_ROLES}?page=1&limit=100`),
    select: selectPayload,
  });

export const useTenantRbacPermissions = () =>
  useQuery({
    queryKey: QUERY_KEYS.TENANT.RBAC_PERMISSIONS,
    queryFn: () =>
      handleGetRequest(
        `${API_ENDPOINTS.SCHOOL.RBAC_PERMISSIONS}?page=1&limit=100`,
      ),
    select: selectPayload,
  });

export const useTenantRbacUserAccess = (userId) =>
  useQuery({
    queryKey: accessQueryKey(userId),
    queryFn: () =>
      handleGetRequest(API_ENDPOINTS.SCHOOL.RBAC_USER_ACCESS(userId)),
    select: selectPayload,
    enabled: Boolean(userId),
  });

export const useCreateTenantCustomRole = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) =>
      handlePostRequest(API_ENDPOINTS.SCHOOL.RBAC_ROLES, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.TENANT.RBAC_ROLES });
    },
  });
};

export const useReplaceTenantRolePermissions = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ roleId, payload }) =>
      handlePutRequest(
        API_ENDPOINTS.SCHOOL.RBAC_ROLE_PERMISSIONS(roleId),
        payload,
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.TENANT.RBAC_ROLES });
      queryClient.invalidateQueries({ queryKey: accessQueryRoot });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.TENANT.CONTEXT });
    },
  });
};

export const useAssignTenantUserRole = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, payload }) =>
      handlePostRequest(
        API_ENDPOINTS.SCHOOL.RBAC_USER_ROLE_ASSIGNMENTS(userId),
        payload,
      ),
    onSuccess: (_response, variables) => {
      queryClient.invalidateQueries({
        queryKey: accessQueryKey(variables.userId),
      });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.TENANT.USERS });
    },
  });
};

export const useSetTenantUserPermissionOverride = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, permissionId, payload }) =>
      handlePutRequest(
        API_ENDPOINTS.SCHOOL.RBAC_USER_PERMISSION_OVERRIDE(
          userId,
          permissionId,
        ),
        payload,
      ),
    onSuccess: (_response, variables) => {
      queryClient.invalidateQueries({
        queryKey: accessQueryKey(variables.userId),
      });
    },
  });
};
