import { z } from "zod";

const optionalText = (max, label) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be ${max} characters or fewer`)
    .optional()
    .or(z.literal(""));

export const minimalSchoolSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "School name must be at least 2 characters")
    .max(160, "School name must be 160 characters or fewer"),
});

export const schoolProfileSchema = z.object({
  name: minimalSchoolSchema.shape.name,
  board: optionalText(100, "Board"),
  type: optionalText(100, "School type"),
  category: optionalText(100, "Category"),
  establishedYear: z
    .union([
      z.literal(""),
      z.coerce
        .number()
        .int("Established year must be a whole number")
        .min(1800, "Established year must be 1800 or later")
        .max(
          new Date().getFullYear(),
          "Established year cannot be in the future"
        ),
    ])
    .optional(),
  website: z
    .union([z.literal(""), z.string().trim().url("Enter a valid website URL")])
    .optional(),
  contactEmail: z
    .union([z.literal(""), z.string().trim().email("Enter a valid email address")])
    .optional(),
  contactPhone: optionalText(30, "Contact phone"),
  whatsappPhone: optionalText(30, "WhatsApp phone"),
  region: optionalText(160, "Region"),
  address: optionalText(500, "Address"),
  timezone: optionalText(100, "Timezone"),
  defaultLanguage: optionalText(20, "Default language"),
});
