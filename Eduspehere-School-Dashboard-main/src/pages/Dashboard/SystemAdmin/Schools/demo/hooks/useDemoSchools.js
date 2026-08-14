import { handlePostRequest } from "@/api/common.api";
import { API_ENDPOINTS, QUERY_KEYS } from "@/utils/api.constants";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";
import { toast } from "react-toastify";
import {
  createIdempotencyKeyManager,
  idempotencyRequestConfig,
} from "../../utils/idempotency.utils";
import {
  buildDemoResetPayload,
  getDemoSchoolFingerprint,
  projectDemoSchoolResult,
} from "../utils/demoSchool.utils";

const invalidateDemoSchoolQueries = (queryClient, schoolId) => {
  queryClient.invalidateQueries({
    queryKey: [QUERY_KEYS.SYSTEM_ADMIN.SCHOOLS],
  });

  if (schoolId) {
    queryClient.invalidateQueries({
      queryKey: QUERY_KEYS.SYSTEM_ADMIN.SCHOOL(schoolId),
    });
  }
};

const useIdempotencyKeys = () => {
  const manager = useRef(null);
  if (!manager.current) manager.current = createIdempotencyKeyManager();
  return manager.current;
};

export const useCreateDemoSchool = () => {
  const queryClient = useQueryClient();
  const idempotencyKeys = useIdempotencyKeys();

  return useMutation({
    mutationFn: async () => {
      const idempotencyKey = idempotencyKeys.get(
        getDemoSchoolFingerprint("create")
      );
      const response = await handlePostRequest(
        API_ENDPOINTS.ONBOARDING.DEMO_SCHOOLS,
        {},
        idempotencyRequestConfig(idempotencyKey)
      );
      return projectDemoSchoolResult(response);
    },
    onSuccess: (result) => {
      idempotencyKeys.reset();
      invalidateDemoSchoolQueries(queryClient, result.school?.id);
      toast.success("Managed demo school is ready");
    },
  });
};

export const useResetDemoSchool = (schoolId) => {
  const queryClient = useQueryClient();
  const idempotencyKeys = useIdempotencyKeys();

  return useMutation({
    mutationFn: async () => {
      const idempotencyKey = idempotencyKeys.get(
        getDemoSchoolFingerprint("reset", schoolId)
      );
      const response = await handlePostRequest(
        API_ENDPOINTS.ONBOARDING.DEMO_SCHOOL_RESET(schoolId),
        buildDemoResetPayload(),
        idempotencyRequestConfig(idempotencyKey)
      );
      return projectDemoSchoolResult(response);
    },
    onSuccess: (result) => {
      idempotencyKeys.reset();
      invalidateDemoSchoolQueries(queryClient, schoolId);
      toast.success(
        result.idempotentReplay
          ? "Completed demo reset safely replayed"
          : "Demo school data was reset"
      );
    },
  });
};
