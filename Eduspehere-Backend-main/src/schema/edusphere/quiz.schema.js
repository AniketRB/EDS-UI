import { z } from 'zod';
import {
  QUIZ_RICH_TEXT_MAX_HTML_LENGTH,
  QUIZ_RICH_TEXT_MAX_TEXT_LENGTH,
  quizRichTextToPlainText,
  sanitizeQuizRichText,
} from '@/utils/quizRichText.js';

const uuid = z.string().uuid();
const trimmed = (minimum, maximum) => z.string().trim().min(minimum).max(maximum);
const isoDateTime = z.string().datetime({ offset: true });

const quizRichText = z
  .string()
  .max(QUIZ_RICH_TEXT_MAX_HTML_LENGTH)
  .transform(sanitizeQuizRichText)
  .superRefine((value, context) => {
    const textLength = quizRichTextToPlainText(value).length;
    if (textLength < 3) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Question text must contain at least 3 visible characters',
      });
    }
    if (textLength > QUIZ_RICH_TEXT_MAX_TEXT_LENGTH) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Question text cannot exceed ${QUIZ_RICH_TEXT_MAX_TEXT_LENGTH} visible characters`,
      });
    }
  });

const quizOptionSchema = z
  .object({
    text: z.string().trim().max(1000).default(''),
    imageAssetId: uuid.optional(),
    isCorrect: z.boolean(),
  })
  .strict()
  .refine((option) => option.text || option.imageAssetId, {
    message: 'Each option requires text, an image, or both',
    path: ['text'],
  });

export const quizQuestionSchema = z
  .object({
    type: z.enum(['MULTIPLE_CHOICE', 'TRUE_FALSE']),
    text: quizRichText,
    imageAssetId: uuid.optional(),
    explanation: trimmed(1, 4000).optional(),
    points: z.number().int().min(1).max(100),
    options: z.array(quizOptionSchema).min(2).max(6),
  })
  .strict()
  .superRefine((question, context) => {
    const normalizedTextOptions = question.options
      .map((option) => option.text.toLocaleLowerCase())
      .filter(Boolean);
    if (new Set(normalizedTextOptions).size !== normalizedTextOptions.length) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['options'],
        message: 'Question options must be unique',
      });
    }

    if (question.options.filter((option) => option.isCorrect).length !== 1) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['options'],
        message: 'Each question must have exactly one correct option',
      });
    }

    if (question.type === 'TRUE_FALSE') {
      const labels = question.options.map((option) => option.text.toLocaleLowerCase()).sort();
      if (question.options.length !== 2 || labels[0] !== 'false' || labels[1] !== 'true') {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['options'],
          message: 'TRUE_FALSE questions require exactly the options True and False',
        });
      }
    }
  });

const quizContentSchema = z
  .object({
    classSectionId: uuid,
    classSubjectId: uuid,
    title: trimmed(3, 180),
    description: trimmed(1, 4000).nullish(),
    instructions: trimmed(1, 4000).nullish(),
    availableFrom: isoDateTime.nullish(),
    deadline: isoDateTime,
    answerKeyUnlockAt: isoDateTime,
    questions: z.array(quizQuestionSchema).min(1).max(50),
  })
  .strict()
  .superRefine((quiz, context) => {
    if (quiz.availableFrom && Date.parse(quiz.availableFrom) >= Date.parse(quiz.deadline)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['availableFrom'],
        message: 'Quiz availability must begin before the submission deadline',
      });
    }
    if (Date.parse(quiz.answerKeyUnlockAt) < Date.parse(quiz.deadline)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['answerKeyUnlockAt'],
        message: 'Answer key unlock time must be at or after the quiz deadline',
      });
    }
  });

export const createQuizSchema = z.object({ quiz: quizContentSchema }).strict();

const activeQuizConfigurationSchema = z
  .object({
    title: trimmed(3, 180),
    description: trimmed(1, 4000).nullish(),
    instructions: trimmed(1, 4000).nullish(),
    deadline: isoDateTime,
    answerKeyUnlockAt: isoDateTime,
  })
  .strict()
  .superRefine((configuration, context) => {
    if (Date.parse(configuration.answerKeyUnlockAt) < Date.parse(configuration.deadline)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['answerKeyUnlockAt'],
        message: 'Answer key unlock time must be at or after the quiz deadline',
      });
    }
  });

export const updateTeacherQuizSchema = z
  .object({
    update: z.discriminatedUnion('mode', [
      z
        .object({
          mode: z.literal('FULL'),
          expectedUpdatedAt: isoDateTime,
          quiz: quizContentSchema,
        })
        .strict(),
      z
        .object({
          mode: z.literal('ACTIVE_CONFIGURATION'),
          expectedUpdatedAt: isoDateTime,
          configuration: activeQuizConfigurationSchema,
        })
        .strict(),
    ]),
  })
  .strict();

export const duplicateTeacherQuizSchema = z
  .object({
    expectedUpdatedAt: isoDateTime.optional(),
  })
  .strict();

export const quizParamsSchema = z.object({ quizId: uuid }).strict();

export const generateQuizQuestionSchema = z
  .object({
    generation: z
      .object({
        classSectionId: uuid,
        classSubjectId: uuid,
        type: z.enum(['MULTIPLE_CHOICE', 'TRUE_FALSE']),
        prompt: trimmed(3, 2000),
        difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
        points: z.coerce.number().int().min(1).max(100).default(1),
      })
      .strict(),
  })
  .strict();

export const quizQuestionParamsSchema = z.object({ quizId: uuid, questionId: uuid }).strict();

export const listTeacherQuizzesQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    status: z.enum(['ALL', 'DRAFT', 'SCHEDULED', 'ACTIVE', 'COMPLETED', 'ARCHIVED']).default('ALL'),
    classSectionId: uuid.optional(),
  })
  .strict();

export const listStudentQuizzesQuerySchema = z
  .object({
    status: z.enum(['ALL', 'PENDING', 'ATTEMPTED', 'MISSED']).default('ALL'),
  })
  .strict();

export const submitQuizSchema = z
  .object({
    answers: z
      .array(
        z
          .object({
            questionId: uuid,
            selectedOptionId: uuid,
          })
          .strict(),
      )
      .min(1)
      .max(50),
  })
  .strict()
  .superRefine(({ answers }, context) => {
    if (new Set(answers.map((answer) => answer.questionId)).size !== answers.length) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['answers'],
        message: 'Each quiz question may be answered only once',
      });
    }
  });

export const saveQuizAnswerSchema = z
  .object({
    answer: z.object({ selectedOptionId: uuid }).strict(),
  })
  .strict();
