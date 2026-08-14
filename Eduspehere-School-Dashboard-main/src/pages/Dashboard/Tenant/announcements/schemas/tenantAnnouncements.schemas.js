import { z } from "zod";

const announcementTargets = [
  "ALL",
  "STUDENTS_ONLY",
  "TEACHERS_ONLY",
  "SPECIFIC_CLASS",
];

const optionalExpiry = z
  .string()
  .refine(
    (value) => value === "" || Number.isFinite(new Date(value).getTime()),
    "Enter a valid expiry date and time"
  )
  .refine(
    (value) => value === "" || new Date(value).getTime() > Date.now(),
    "Expiry must be in the future"
  )
  .refine(
    (value) =>
      value === "" ||
      new Date(value).getTime() <= Date.now() + 366 * 24 * 60 * 60 * 1000,
    "Expiry cannot be more than one year away"
  );

export const tenantAnnouncementFormSchema = z
  .object({
    target: z.enum(announcementTargets),
    priority: z.enum(["NORMAL", "URGENT", "FYI"]),
    title: z
      .string()
      .trim()
      .min(2, "Title must be at least 2 characters")
      .max(180, "Title must be 180 characters or fewer"),
    body: z
      .string()
      .trim()
      .min(1, "Announcement text is required")
      .max(5000, "Announcement text must be 5000 characters or fewer"),
    expiresAt: optionalExpiry,
    classSectionIds: z.array(z.string().uuid()).max(25),
  })
  .strict()
  .superRefine((values, context) => {
    if (new Set(values.classSectionIds).size !== values.classSectionIds.length) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["classSectionIds"],
        message: "Each class section can be selected only once",
      });
    }
    if (values.target === "SPECIFIC_CLASS" && !values.classSectionIds.length) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["classSectionIds"],
        message: "Select at least one class section",
      });
    }
    if (values.target !== "SPECIFIC_CLASS" && values.classSectionIds.length) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["classSectionIds"],
        message: "Class sections are available only for a specific-class audience",
      });
    }
  });

export const tenantAnnouncementFilterSchema = z
  .object({
    target: z.enum(["ALL", ...announcementTargets]),
    priority: z.enum(["ALL", "NORMAL", "URGENT", "FYI"]),
    state: z.enum(["ALL", "ACTIVE", "EXPIRED"]),
  })
  .strict();
