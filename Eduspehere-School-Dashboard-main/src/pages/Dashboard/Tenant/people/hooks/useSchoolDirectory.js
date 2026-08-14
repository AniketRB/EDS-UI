import axiosInstance from "@/core/axios";
import { API_ENDPOINTS, QUERY_KEYS } from "@/utils/api.constants";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { buildDirectoryUrl } from "../utils/schoolDirectory.utils";

const selectPayload = (response) =>
  response?.data?.data ?? response?.data ?? response;
const statusOf = (error) => Number(error?.response?.status ?? 0);
const retry = (failureCount, error) =>
  ![401, 403, 404].includes(statusOf(error)) && failureCount < 2;

const useDirectoryQuery = (queryKey, endpoint, filters, enabled = true) =>
  useQuery({
    queryKey: [...queryKey, filters],
    queryFn: async () =>
      selectPayload(
        await axiosInstance.get(buildDirectoryUrl(endpoint, filters)),
      ),
    enabled,
    placeholderData: keepPreviousData,
    retry,
  });

export const useStudentDirectory = (filters) =>
  useDirectoryQuery(
    QUERY_KEYS.TENANT.STUDENT_DIRECTORY,
    API_ENDPOINTS.SCHOOL.STUDENT_DIRECTORY,
    filters,
  );

export const useFacultyDirectory = (filters, enabled) =>
  useDirectoryQuery(
    QUERY_KEYS.TENANT.FACULTY_DIRECTORY,
    API_ENDPOINTS.SCHOOL.FACULTY_DIRECTORY,
    filters,
    enabled,
  );

export const useFacultyProfile = (staffUserId, enabled) =>
  useQuery({
    queryKey: QUERY_KEYS.TENANT.FACULTY_PROFILE(staffUserId),
    queryFn: async () =>
      selectPayload(
        await axiosInstance.get(
          API_ENDPOINTS.SCHOOL.FACULTY_PROFILE(staffUserId),
        ),
      ),
    enabled: Boolean(staffUserId) && enabled,
    staleTime: 30_000,
    retry,
  });
