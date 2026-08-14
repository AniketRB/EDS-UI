import { z } from "zod";

export const dropSubmissionSchema = z
  .object({
    categorySlug: z.string().trim().min(1).max(80),
    text: z
      .string()
      .trim()
      .min(10, "Write at least 10 characters")
      .max(2000, "Keep the message to 2,000 characters or fewer"),
  })
  .strict();

export const dropReceiptLookupSchema = z
  .object({
    submissionId: z
      .string()
      .trim()
      .uuid("Enter the receipt ID exactly as it was issued"),
  })
  .strict();

export const buildDropSubmissionBody = (value) => {
  const parsed = dropSubmissionSchema.parse(value);
  return {
    categorySlug: parsed.categorySlug,
    text: parsed.text,
  };
};
