export const getTenantSchoolProfileDefaults = (school = {}) => ({
  name: school.name || "",
  board: school.board || "",
  type: school.type || "",
  category: school.category || "",
  website: school.website || "",
  contactEmail: school.contactEmail || "",
  contactPhone: school.contactPhone || "",
  region: school.region || "",
  timezone: school.timezone || "Asia/Kolkata",
  defaultLanguage: school.defaultLanguage || "",
});

export const buildTenantSchoolProfilePayload = (values, dirtyFields) => {
  const school = Object.fromEntries(
    Object.entries(values)
      .filter(([key]) => Boolean(dirtyFields[key]))
      .map(([key, value]) => {
        if (key === "name" || key === "timezone") return [key, value.trim()];
        if (value === "" || value === undefined) return [key, null];
        return [key, typeof value === "string" ? value.trim() : value];
      })
  );
  return { school };
};

export const getTenantProfileErrorMessage = (error) =>
  error?.message ||
  error?.error?.message ||
  error?.errors?.[0]?.message ||
  "The school profile could not be saved.";
