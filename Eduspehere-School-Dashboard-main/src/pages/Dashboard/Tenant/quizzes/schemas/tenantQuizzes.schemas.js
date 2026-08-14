import { z } from "zod";
import { quizRichTextToPlainText } from "../utils/quizRichText.utils.js";

const uuid = z.string().uuid();

const tenantQuizRichTextSchema = z
  .string()
  .max(12000, "Question formatting is too large.")
  .superRefine((value, context) => {
    const visibleLength = quizRichTextToPlainText(value).length;
    if (visibleLength < 3) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Add at least 3 visible characters.",
      });
    }
    if (visibleLength > 2000) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Question text cannot exceed 2,000 visible characters.",
      });
    }
  });

export const tenantQuizQuestionTypes = Object.freeze([
  "MULTIPLE_CHOICE",
  "TRUE_FALSE",
]);

const tenantQuizOptionSchema = z
  .object({
    text: z.string().trim().max(1000),
    imageAssetId: z.union([z.literal(""), uuid]).default(""),
    isCorrect: z.boolean(),
  })
  .strict()
  .refine((option) => option.text || option.imageAssetId, {
    message: "Add option text, an image, or both.",
    path: ["text"],
  });

const tenantQuizQuestionSchema = z
  .object({
    type: z.enum(tenantQuizQuestionTypes),
    text: tenantQuizRichTextSchema,
    imageAssetId: z.union([z.literal(""), uuid]).default(""),
    explanation: z.string().trim().max(4000),
    points: z.coerce.number().int().min(1).max(100),
    options: z.array(tenantQuizOptionSchema).min(2).max(6),
  })
  .strict()
  .superRefine((question, context) => {
    const labels = question.options
      .map((option) => option.text.toLocaleLowerCase())
      .filter(Boolean);
    if (new Set(labels).size !== labels.length) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["options"],
        message: "Answer choices must be unique.",
      });
    }
    if (question.options.filter((option) => option.isCorrect).length !== 1) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["options"],
        message: "Choose exactly one correct answer.",
      });
    }
    if (question.type === "TRUE_FALSE") {
      const sorted = question.options
        .map((option) => option.text.toLocaleLowerCase())
        .sort();
      if (
        question.options.length !== 2 ||
        sorted[0] !== "false" ||
        sorted[1] !== "true"
      ) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["options"],
          message: "True/False questions use exactly True and False.",
        });
      }
    }
  });

export const tenantQuizFormSchema = z
  .object({
    classSectionId: uuid,
    classSubjectId: uuid,
    title: z.string().trim().min(3).max(180),
    description: z.string().trim().max(4000),
    instructions: z.string().trim().max(4000),
    availabilityMode: z.enum(["IMMEDIATE", "SCHEDULED"]),
    availableFrom: z.string(),
    deadline: z.string().min(1, "Choose a deadline."),
    answerKeyUnlockAt: z.string().min(1, "Choose when answers unlock."),
    questions: z.array(tenantQuizQuestionSchema).min(1).max(50),
  })
  .strict()
  .superRefine((values, context) => {
    const availableFrom = new Date(values.availableFrom);
    const deadline = new Date(values.deadline);
    const unlockAt = new Date(values.answerKeyUnlockAt);
    if (
      values.availabilityMode === "SCHEDULED" &&
      (Number.isNaN(availableFrom.getTime()) || availableFrom <= new Date())
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["availableFrom"],
        message: "Choose a future date and time.",
      });
    }
    if (
      values.availabilityMode === "SCHEDULED" &&
      !Number.isNaN(availableFrom.getTime()) &&
      !Number.isNaN(deadline.getTime()) &&
      availableFrom >= deadline
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["availableFrom"],
        message: "The quiz must open before its submission deadline.",
      });
    }
    if (Number.isNaN(deadline.getTime()) || deadline <= new Date()) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["deadline"],
        message: "Deadline must be a future date and time.",
      });
    }
    if (Number.isNaN(unlockAt.getTime()) || unlockAt < deadline) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["answerKeyUnlockAt"],
        message: "Answer keys cannot unlock before the deadline.",
      });
    }
  });

export const tenantQuizFilterSchema = z
  .object({
    status: z.enum([
      "ALL",
      "DRAFT",
      "SCHEDULED",
      "ACTIVE",
      "COMPLETED",
      "ARCHIVED",
    ]),
    classSectionId: z.union([z.literal(""), uuid]),
  })
  .strict();
