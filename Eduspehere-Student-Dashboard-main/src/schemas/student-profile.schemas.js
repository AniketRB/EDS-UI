import { z } from "zod";

export const ownStudentProfileEditSchema = z
  .object({
    phone: z.string().trim().max(30).optional(),
    gender: z.enum(["", "FEMALE", "MALE", "OTHER", "NOT_DISCLOSED"]).optional(),
    dateOfBirth: z.string().optional(),
    guardianName: z.string().trim().max(160).optional(),
    guardianPhone: z.string().trim().max(30).optional(),
    aspiration: z
      .string()
      .trim()
      .max(500, "Keep your aspiration to 500 characters or fewer"),
    interestsText: z.string().max(730),
  })
  .strict()
  .superRefine((values, context) => {
    if (values.phone && values.phone.length < 7) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["phone"],
        message: "Enter a valid phone number",
      });
    }
    if (values.guardianName && values.guardianName.length < 2) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["guardianName"],
        message: "Enter at least 2 characters",
      });
    }
    if (values.guardianPhone && values.guardianPhone.length < 7) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["guardianPhone"],
        message: "Enter a valid phone number",
      });
    }
    if (values.dateOfBirth && new Date(`${values.dateOfBirth}T00:00:00Z`) > new Date()) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["dateOfBirth"],
        message: "Date of birth cannot be in the future",
      });
    }
    const interests = values.interestsText
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
    if (interests.length > 12) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["interestsText"],
        message: "Add no more than 12 interests",
      });
    }
    if (interests.some((item) => item.length > 60)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["interestsText"],
        message: "Each interest must be 60 characters or fewer",
      });
    }
    if (
      new Set(interests.map((item) => item.toLocaleLowerCase())).size !==
      interests.length
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["interestsText"],
        message: "Remove repeated interests",
      });
    }
  });

export const buildOwnStudentProfileEditBody = (values) => {
  const parsed = ownStudentProfileEditSchema.parse(values);
  return {
    profile: {
      ...(parsed.phone !== undefined ? { phone: parsed.phone || null } : {}),
      ...(parsed.gender !== undefined ? { gender: parsed.gender || null } : {}),
      ...(parsed.dateOfBirth !== undefined
        ? { dateOfBirth: parsed.dateOfBirth || null }
        : {}),
      ...(parsed.guardianName !== undefined
        ? { guardianName: parsed.guardianName || null }
        : {}),
      ...(parsed.guardianPhone !== undefined
        ? { guardianPhone: parsed.guardianPhone || null }
        : {}),
      aspiration: parsed.aspiration || null,
      interests: parsed.interestsText
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
    },
  };
};
