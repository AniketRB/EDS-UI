import {
  handleGetRequest,
  handlePatchRequest,
  handlePostRequest,
} from "@/api/common.api";
import { API_ENDPOINTS, QUERY_KEYS } from "@/utils/api.constants";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useRef } from "react";
import { toast } from "react-toastify";
import {
  createIdempotencyKeyManager,
  idempotencyRequestConfig,
} from "../utils/idempotency.utils";

const selectPayload = (response) => response?.data ?? response;

const buildSchoolsUrl = ({ page, limit, search, status }) => {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });

  if (search?.trim()) params.set("search", search.trim());
  if (status && status !== "ALL") params.set("status", status);

  return `${API_ENDPOINTS.ONBOARDING.SCHOOLS}?${params.toString()}`;
};

const invalidateSchoolQueries = (queryClient, schoolId) => {
  queryClient.invalidateQueries({
    queryKey: [QUERY_KEYS.SYSTEM_ADMIN.SCHOOLS],
  });

  if (schoolId) {
    queryClient.invalidateQueries({
      queryKey: QUERY_KEYS.SYSTEM_ADMIN.SCHOOL(schoolId),
    });
  }
};

export const useSystemAdminSchools = (filters) =>
  useQuery({
    queryKey: [QUERY_KEYS.SYSTEM_ADMIN.SCHOOLS, filters],
    queryFn: () => handleGetRequest(buildSchoolsUrl(filters)),
    select: selectPayload,
    placeholderData: keepPreviousData,
  });

export const useCreateSchoolTenant = () => {
  const queryClient = useQueryClient();
  const idempotencyKeys = useRef(null);
  if (!idempotencyKeys.current) {
    idempotencyKeys.current = createIdempotencyKeyManager();
  }

  return useMutation({
    mutationFn: (payload) => {
      const fingerprint = payload.school.name.trim();
      const idempotencyKey = idempotencyKeys.current.get(fingerprint);

      return handlePostRequest(
        API_ENDPOINTS.ONBOARDING.SCHOOLS,
        payload,
        idempotencyRequestConfig(idempotencyKey)
      );
    },
    onSuccess: (response) => {
      const payload = selectPayload(response);
      idempotencyKeys.current.reset();
      invalidateSchoolQueries(queryClient, payload?.school?.id);
      toast.success(response?.message || "School created successfully");
    },
  });
};

export const useSchoolDetails = (schoolId) =>
  useQuery({
    queryKey: QUERY_KEYS.SYSTEM_ADMIN.SCHOOL(schoolId),
    queryFn: () => handleGetRequest(API_ENDPOINTS.ONBOARDING.SCHOOL(schoolId)),
    select: selectPayload,
    enabled: Boolean(schoolId),
  });

export const useUpdateSchoolProfile = (schoolId) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (school) =>
      handlePatchRequest(API_ENDPOINTS.ONBOARDING.SCHOOL(schoolId), {
        school,
      }),
    onSuccess: (response) => {
      invalidateSchoolQueries(queryClient, schoolId);
      toast.success(response?.message || "School profile updated");
    },
  });
};

export const useUpdateSchoolStatus = (schoolId) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (status) =>
      handlePatchRequest(API_ENDPOINTS.ONBOARDING.SCHOOL_STATUS(schoolId), {
        status,
      }),
    onSuccess: (response) => {
      invalidateSchoolQueries(queryClient, schoolId);
      toast.success(response?.message || "School status updated");
    },
  });
};
