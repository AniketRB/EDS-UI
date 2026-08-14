import { z } from "zod";

const optionalText = (maximum, label) =>
  z
    .string()
    .trim()
    .max(maximum, `${label} must be ${maximum} characters or fewer`)
    .optional()
    .or(z.literal(""));

export const tenantSchoolProfileSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "School name must be at least 2 characters")
      .max(160, "School name must be 160 characters or fewer"),
    board: optionalText(80, "Board"),
    type: optionalText(80, "School type"),
    category: optionalText(80, "Category"),
    website: z
      .union([
        z.literal(""),
        z.string().trim().url("Enter a valid website URL").max(500),
      ])
      .optional(),
    contactEmail: z
      .union([
        z.literal(""),
        z.string().trim().email("Enter a valid email address").max(160),
      ])
      .optional(),
    contactPhone: optionalText(30, "Contact phone"),
    region: optionalText(80, "Region"),
    timezone: z
      .string()
      .trim()
      .min(1, "Timezone cannot be empty")
      .max(64, "Timezone must be 64 characters or fewer"),
    defaultLanguage: optionalText(40, "Default language"),
  })
  .strict();
