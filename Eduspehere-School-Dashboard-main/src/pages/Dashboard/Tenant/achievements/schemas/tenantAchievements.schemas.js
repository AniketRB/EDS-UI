import { z } from "zod";

const uuid = z.string().uuid();

export const tenantAchievementStatuses = Object.freeze([
  "ALL",
  "SUBMITTED",
  "NEEDS_SECOND_APPROVAL",
  "VERIFIED",
  "DECLINED",
]);

export const tenantAchievementDeclineReasons = Object.freeze([
  "INSUFFICIENT_EVIDENCE",
  "DUPLICATE",
  "NOT_APPLICABLE",
  "OTHER",
]);

export const tenantAchievementSubmissionSchema = z
  .object({
    classSectionId: uuid,
    studentUserId: uuid,
    title: z.string().trim().min(2).max(180),
    categoryId: uuid,
    description: z.string().trim().max(4000),
    evidenceAssetId: uuid,
  })
  .strict();

export const tenantAchievementReviewSchema = z
  .object({
    action: z.enum(["APPROVE", "DECLINE"]),
    reason: z.enum(tenantAchievementDeclineReasons),
    awardedPoints: z.coerce.number().int().min(0).max(10000).optional(),
  })
  .strict();

export const tenantAchievementCategorySchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    minPoints: z.coerce.number().int().min(0).max(10000),
    maxPoints: z.coerce.number().int().min(1).max(10000),
    growthWeight: z.coerce.number().gt(0).max(100),
    sortOrder: z.coerce.number().int().min(0).max(10000),
  })
  .strict()
  .refine((value) => value.maxPoints >= value.minPoints, {
    path: ["maxPoints"],
    message: "Maximum points must be at least minimum points",
  });

export const tenantAchievementFilterSchema = z
  .object({
    status: z.enum(tenantAchievementStatuses),
    classSectionId: z.union([z.literal(""), uuid]),
  })
  .strict();
