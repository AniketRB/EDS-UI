import { z } from "zod";

const optionalAssetId = z.union([z.literal(""), z.string().uuid()]);

export const homeworkSubmissionSchema = z
  .object({
    response: z
      .string()
      .trim()
      .max(10000, "Keep the response to 10,000 characters or fewer"),
    attachmentAssetId: optionalAssetId,
    pollOptionId: z.string().max(80).default(""),
  })
  .strict()
  .superRefine((value, context) => {
    if (!value.response && !value.attachmentAssetId && !value.pollOptionId) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["response"],
        message:
          "Write a response, choose a poll option, or add a Media Vault attachment",
      });
    }
  });

export const buildHomeworkSubmissionBody = (value) => {
  const parsed = homeworkSubmissionSchema.parse(value);
  return {
    submission: {
      response: parsed.response || null,
      attachmentAssetId: parsed.attachmentAssetId || null,
      ...(parsed.pollOptionId ? { pollOptionId: parsed.pollOptionId } : {}),
    },
  };
};
