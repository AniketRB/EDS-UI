import axiosInstance from "@/core/axios";
import { API_ENDPOINTS, QUERY_KEYS } from "@/utils/api.constants";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";
import {
  createIdempotencyKeyManager,
  idempotencyRequestConfig,
} from "../../../SystemAdmin/Schools/utils/idempotency.utils";
import { getTenantTeacherNoticeFingerprint } from "../utils/tenantTeacherNotice.utils";

const selectPayload = (response) => response?.data ?? response;

export const useComposeTenantTeacherNotice = () => {
  const queryClient = useQueryClient();
  const idempotencyKeys = useRef(null);
  if (!idempotencyKeys.current) {
    idempotencyKeys.current = createIdempotencyKeyManager();
  }

  return useMutation({
    mutationFn: async (payload) => {
      const key = idempotencyKeys.current.get(
        getTenantTeacherNoticeFingerprint(payload),
      );
      const response = await axiosInstance.post(
        API_ENDPOINTS.SCHOOL.TEACHER_NOTICES,
        payload,
        idempotencyRequestConfig(key),
      );
      const result = selectPayload(response.data);
      return {
        notice: result?.notice,
        idempotentReplay: Boolean(result?.idempotentReplay),
      };
    },
    onSuccess: () => {
      idempotencyKeys.current.reset();
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.TENANT.SENT_TEACHER_NOTICES,
      });
    },
    gcTime: 0,
  });
};
