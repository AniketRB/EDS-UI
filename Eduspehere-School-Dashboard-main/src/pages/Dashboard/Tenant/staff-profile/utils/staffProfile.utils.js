import {
  adminStaffProfileSchema,
  teacherStaffProfileSchema,
} from "../schemas/staffProfile.schemas.js";

const nullIfBlank = (value) => {
  const text = String(value ?? "").trim();
  return text || null;
};

export const staffProfileDefaults = (data) => {
  const teacher = data?.user?.kind === "TEACHER";
  return teacher
    ? {
        phone: data?.user?.phone ?? "",
        title: data?.profile?.title ?? "",
        experience: data?.profile?.experience ?? "",
        education: data?.profile?.education ?? "",
        bio: data?.profile?.bio ?? "",
      }
    : {
        phone: data?.user?.phone ?? "",
        years:
          data?.profile?.years === null || data?.profile?.years === undefined
            ? ""
            : String(data.profile.years),
        bio: data?.profile?.bio ?? "",
      };
};

export const buildStaffProfilePayload = (values, kind) => {
  if (kind === "TEACHER") {
    const parsed = teacherStaffProfileSchema.parse(values);
    return {
      phone: nullIfBlank(parsed.phone),
      title: nullIfBlank(parsed.title),
      experience: nullIfBlank(parsed.experience),
      education: nullIfBlank(parsed.education),
      bio: nullIfBlank(parsed.bio),
    };
  }
  const parsed = adminStaffProfileSchema.parse(values);
  return {
    phone: nullIfBlank(parsed.phone),
    years: parsed.years === "" ? null : Number(parsed.years),
    bio: nullIfBlank(parsed.bio),
  };
};

export const formatStaffProfileDate = (value, fallback = "Not available") => {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return fallback;
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(
    date,
  );
};

export const formatStaffProfileMetric = (value, suffix = "") =>
  value === null || value === undefined ? "Not available" : `${value}${suffix}`;

export const getStaffProfileErrorMessage = (error) =>
  error?.response?.data?.message ||
  error?.message ||
  "The staff profile request could not be completed.";
