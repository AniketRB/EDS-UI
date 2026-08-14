import axiosInstance from "@/core/axios";
import { API_ENDPOINTS, QUERY_KEYS } from "@/utils/api.constants";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { buildTenantAuditSearchParams } from "../utils/tenantAudit.utils";

const selectPayload = (response) => response?.data ?? response;
const getStatus = (error) => Number(error?.response?.status ?? 0);

export const useTenantAudit = (filters) =>
  useQuery({
    queryKey: [...QUERY_KEYS.TENANT.AUDIT, filters],
    queryFn: async () => {
      const query = buildTenantAuditSearchParams(filters);
      const response = await axiosInstance.get(
        `${API_ENDPOINTS.SCHOOL.AUDIT}?${query}`,
      );
      return response.data;
    },
    select: selectPayload,
    placeholderData: keepPreviousData,
    retry: (failureCount, error) =>
      ![401, 403].includes(getStatus(error)) && failureCount < 2,
  });

export const useTenantAuditDetail = (auditId) =>
  useQuery({
    queryKey: QUERY_KEYS.TENANT.AUDIT_DETAIL(auditId),
    queryFn: async () => {
      const response = await axiosInstance.get(
        API_ENDPOINTS.SCHOOL.AUDIT_DETAIL(auditId),
      );
      return selectPayload(response.data);
    },
    enabled: Boolean(auditId),
    retry: (failureCount, error) =>
      ![401, 403, 404].includes(getStatus(error)) && failureCount < 2,
  });
