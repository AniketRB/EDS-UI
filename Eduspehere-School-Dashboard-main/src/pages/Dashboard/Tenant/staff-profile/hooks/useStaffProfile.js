import axiosInstance from "@/core/axios";
import { API_ENDPOINTS, QUERY_KEYS } from "@/utils/api.constants";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

const selectPayload = (response) => response?.data ?? response;
const statusOf = (error) => Number(error?.response?.status ?? 0);

export const useStaffProfile = () =>
  useQuery({
    queryKey: QUERY_KEYS.TENANT.STAFF_PROFILE,
    queryFn: async () => {
      const response = await axiosInstance.get(
        API_ENDPOINTS.SCHOOL.STAFF_PROFILE,
      );
      return selectPayload(response.data);
    },
    staleTime: 30_000,
    gcTime: 0,
    retry: (failureCount, error) =>
      ![401, 403, 404].includes(statusOf(error)) && failureCount < 2,
  });

export const useUpdateStaffProfile = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload) => {
      const response = await axiosInstance.patch(
        API_ENDPOINTS.SCHOOL.STAFF_PROFILE,
        payload,
      );
      return selectPayload(response.data);
    },
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.TENANT.STAFF_PROFILE,
      }),
    gcTime: 0,
  });
};
