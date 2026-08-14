import axiosInstance from "@/core/axios";
import { API_ENDPOINTS, QUERY_KEYS } from "@/utils/api.constants";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

const payloadOf = (response) =>
  response?.data?.data ?? response?.data ?? response;

const categoryOf = (category) => ({
  id: String(category?.id ?? ""),
  name: String(category?.name ?? ""),
  slug: String(category?.slug ?? ""),
  minPoints: Number(category?.minPoints ?? 0),
  maxPoints: Number(category?.maxPoints ?? 0),
  growthWeight: Number(category?.growthWeight ?? 0),
  isActive: category?.isActive === true,
  sortOrder: Number(category?.sortOrder ?? 0),
});

const categoryQueryKey = (schoolId, tenantMode) =>
  tenantMode
    ? QUERY_KEYS.TENANT.CONFIGURATION_ACHIEVEMENT_CATEGORIES
    : QUERY_KEYS.SYSTEM_ADMIN.SCHOOL_ACHIEVEMENT_CATEGORIES(schoolId);

const collectionEndpoint = (schoolId, tenantMode) =>
  tenantMode
    ? API_ENDPOINTS.SCHOOL.CONFIGURATION_ACHIEVEMENT_CATEGORIES
    : API_ENDPOINTS.ONBOARDING.SCHOOL_ACHIEVEMENT_CATEGORIES(schoolId);

const resourceEndpoint = (schoolId, categoryId, tenantMode) =>
  tenantMode
    ? API_ENDPOINTS.SCHOOL.CONFIGURATION_ACHIEVEMENT_CATEGORY(categoryId)
    : API_ENDPOINTS.ONBOARDING.SCHOOL_ACHIEVEMENT_CATEGORY(
        schoolId,
        categoryId,
      );

const invalidateCategories = (queryClient, schoolId, tenantMode) =>
  Promise.all([
    queryClient.invalidateQueries({
      queryKey: categoryQueryKey(schoolId, tenantMode),
    }),
    ...(tenantMode
      ? [
          queryClient.invalidateQueries({
            queryKey: QUERY_KEYS.TENANT.ACHIEVEMENT_CATEGORIES,
          }),
        ]
      : []),
  ]);

export const useAchievementCategoryConfiguration = (
  schoolId,
  { tenantMode = false } = {},
) =>
  useQuery({
    queryKey: categoryQueryKey(schoolId, tenantMode),
    queryFn: async () => {
      const response = await axiosInstance.get(
        collectionEndpoint(schoolId, tenantMode),
      );
      const payload = payloadOf(response);
      return Array.isArray(payload?.items)
        ? payload.items.map(categoryOf).filter((category) => category.id)
        : [];
    },
    enabled: tenantMode || Boolean(schoolId),
    staleTime: 30_000,
    gcTime: 0,
    retry: false,
  });

export const useCreateAchievementCategoryConfiguration = (
  schoolId,
  { tenantMode = false } = {},
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (category) => {
      const response = await axiosInstance.post(
        collectionEndpoint(schoolId, tenantMode),
        { category },
      );
      return categoryOf(payloadOf(response)?.category);
    },
    onSuccess: () => invalidateCategories(queryClient, schoolId, tenantMode),
    gcTime: 0,
  });
};

export const useUpdateAchievementCategoryConfiguration = (
  schoolId,
  { tenantMode = false } = {},
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ categoryId, category }) => {
      const response = await axiosInstance.patch(
        resourceEndpoint(schoolId, categoryId, tenantMode),
        { category },
      );
      return categoryOf(payloadOf(response)?.category);
    },
    onSuccess: () => invalidateCategories(queryClient, schoolId, tenantMode),
    gcTime: 0,
  });
};
