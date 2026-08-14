import { z } from "zod";

export const achievementSubmissionSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(2, "Write at least 2 characters")
      .max(180, "Keep the title to 180 characters or fewer"),
    categoryId: z.string().uuid("Select an achievement category"),
    description: z
      .string()
      .trim()
      .max(4000, "Keep the description to 4,000 characters or fewer")
      .optional()
      .transform((value) => value || undefined),
    evidenceAssetId: z.string().uuid("Choose evidence from your Media Vault"),
  })
  .strict();

export const buildAchievementSubmissionBody = (value) => {
  const parsed = achievementSubmissionSchema.parse(value);
  return {
    achievement: {
      title: parsed.title,
      categoryId: parsed.categoryId,
      ...(parsed.description ? { description: parsed.description } : {}),
      evidenceAssetId: parsed.evidenceAssetId,
    },
  };
};
