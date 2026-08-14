export const getApiErrorMessage = (
  error,
  fallback = "Something went wrong. Please try again."
) =>
  error?.message ||
  error?.error?.message ||
  error?.errors?.[0]?.message ||
  fallback;

export const getSchoolId = (school) => school?.id ?? school?.schoolId;

export const getSchoolProfileDefaults = (school = {}) => ({
  name: school.name || "",
  board: school.board || "",
  type: school.type || "",
  category: school.category || "",
  establishedYear: school.establishedYear?.toString() || "",
  website: school.website || "",
  contactEmail: school.contactEmail || "",
  contactPhone: school.contactPhone || "",
  whatsappPhone: school.whatsappPhone || "",
  region: school.region || "",
  address: typeof school.address === "string" ? school.address : "",
  timezone: school.timezone || "",
  defaultLanguage: school.defaultLanguage || "",
});

export const buildDirtySchoolProfile = (values, dirtyFields) =>
  Object.fromEntries(
    Object.entries(values)
      .filter(([key]) => dirtyFields[key])
      .map(([key, value]) => {
        if (key === "name") return [key, value.trim()];
        if (value === "" || value === undefined) return [key, null];
        return [key, typeof value === "string" ? value.trim() : value];
      })
  );

export const normalizePagination = (pagination, fallback) => {
  const page = Number(pagination?.page ?? pagination?.currentPage ?? fallback.page);
  const limit = Number(pagination?.limit ?? pagination?.pageSize ?? fallback.limit);
  const total = Number(pagination?.total ?? pagination?.totalItems ?? 0);
  const totalPages = Math.max(
    1,
    Number(
      pagination?.totalPages ??
        pagination?.pageCount ??
        (total ? Math.ceil(total / limit) : 1)
    )
  );

  return {
    page,
    limit,
    total,
    totalPages,
    hasPrevious: pagination?.hasPrevious ?? pagination?.hasPrev ?? page > 1,
    hasNext: pagination?.hasNext ?? page < totalPages,
  };
};

export const normalizeSetupProgress = (setupProgress) => {
  if (typeof setupProgress === "number") {
    return { percentage: setupProgress, completed: null, total: null, steps: [] };
  }

  const completed =
    setupProgress?.completedSteps ?? setupProgress?.completed ?? null;
  const total = setupProgress?.totalSteps ?? setupProgress?.total ?? null;
  const calculated =
    completed !== null && total
      ? Math.round((Number(completed) / Number(total)) * 100)
      : 0;
  const percentage = Number(
    setupProgress?.percentage ?? setupProgress?.percent ?? calculated
  );
  const steps = setupProgress?.steps ?? setupProgress?.sections ?? [];

  return {
    percentage: Math.min(100, Math.max(0, Number.isFinite(percentage) ? percentage : 0)),
    completed,
    total,
    steps: Array.isArray(steps) ? steps : [],
  };
};
