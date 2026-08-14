export const studentDirectoryDefaults = Object.freeze({
  page: 1,
  limit: 20,
  search: "",
  status: "ACTIVE",
  classSectionId: "ALL",
  gender: "ALL",
  sortBy: "NAME",
  sortDirection: "asc",
});

export const facultyDirectoryDefaults = Object.freeze({
  page: 1,
  limit: 20,
  search: "",
  status: "ACTIVE",
  classSectionId: "ALL",
  sortBy: "NAME",
  sortDirection: "asc",
});

export const buildDirectoryUrl = (endpoint, filters) => {
  const params = new URLSearchParams({
    page: String(filters.page),
    limit: String(filters.limit),
    sortBy: filters.sortBy,
    sortDirection: filters.sortDirection,
  });
  for (const key of ["search", "status", "classSectionId", "gender"]) {
    const value = filters[key];
    if (value && value !== "ALL") params.set(key, String(value).trim());
  }
  return `${endpoint}?${params.toString()}`;
};

export const normalizeDirectoryPagination = (pagination, fallback) => ({
  page: Number(pagination?.page ?? fallback.page),
  limit: Number(pagination?.limit ?? fallback.limit),
  total: Number(pagination?.total ?? 0),
  totalPages: Math.max(1, Number(pagination?.totalPages ?? 1)),
  hasNext: Boolean(pagination?.hasNext),
  hasPrevious: Boolean(pagination?.hasPrevious),
});

export const formatDirectoryDate = (value) => {
  if (!value) return "Not yet";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not yet";
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(
    date,
  );
};

export const getDirectoryInitials = (fullName) =>
  String(fullName || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase() || "?";

export const getDirectoryErrorMessage = (error, audience) =>
  error?.message ||
  error?.response?.data?.message ||
  `${audience} directory could not be loaded.`;
