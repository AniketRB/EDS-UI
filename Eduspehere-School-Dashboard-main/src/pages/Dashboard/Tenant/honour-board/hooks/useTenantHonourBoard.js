import axiosInstance from "@/core/axios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";
import {
  createIdempotencyKeyManager,
  idempotencyRequestConfig,
} from "../../../SystemAdmin/Schools/utils/idempotency.utils";
import {
  getTenantGrowthLeaderFeatureFingerprint,
  getTenantHousePointsFingerprint,
  projectTenantHonourBoard,
} from "../utils/tenantHonourBoard.utils";

const ENDPOINT = "/school/honour-board";
export const TENANT_HONOUR_BOARD_QUERY_KEY = ["tenant", "honour-board"];

const selectPayload = (response) => response?.data ?? response;
const statusOf = (error) => Number(error?.response?.status ?? 0);

export const useTenantHonourBoard = (enabled = true) =>
  useQuery({
    queryKey: TENANT_HONOUR_BOARD_QUERY_KEY,
    queryFn: async () => {
      const response = await axiosInstance.get(ENDPOINT);
      return projectTenantHonourBoard(selectPayload(response.data));
    },
    enabled,
    gcTime: 0,
    retry: (failureCount, error) =>
      ![401, 403, 404].includes(statusOf(error)) && failureCount < 2,
  });

export const useAddTenantHousePoints = () => {
  const queryClient = useQueryClient();
  const keys = useRef(null);
  if (!keys.current) keys.current = createIdempotencyKeyManager();

  return useMutation({
    mutationFn: async ({ houseId, payload }) => {
      const key = keys.current.get(
        getTenantHousePointsFingerprint(houseId, payload),
      );
      const response = await axiosInstance.post(
        `${ENDPOINT}/houses/${encodeURIComponent(houseId)}/points`,
        payload,
        idempotencyRequestConfig(key),
      );
      return selectPayload(response.data);
    },
    onSuccess: () => {
      keys.current.reset();
      queryClient.invalidateQueries({
        queryKey: TENANT_HONOUR_BOARD_QUERY_KEY,
      });
    },
    gcTime: 0,
  });
};

export const useFeatureTenantGrowthLeader = () => {
  const queryClient = useQueryClient();
  const keys = useRef(null);
  if (!keys.current) keys.current = createIdempotencyKeyManager();

  return useMutation({
    mutationFn: async ({ studentId, payload }) => {
      const key = keys.current.get(
        getTenantGrowthLeaderFeatureFingerprint(studentId, payload),
      );
      const response = await axiosInstance.post(
        `${ENDPOINT}/leaders/${encodeURIComponent(studentId)}/feature`,
        payload,
        idempotencyRequestConfig(key),
      );
      return selectPayload(response.data);
    },
    onSuccess: () => {
      keys.current.reset();
      queryClient.invalidateQueries({
        queryKey: TENANT_HONOUR_BOARD_QUERY_KEY,
      });
    },
    gcTime: 0,
  });
};
