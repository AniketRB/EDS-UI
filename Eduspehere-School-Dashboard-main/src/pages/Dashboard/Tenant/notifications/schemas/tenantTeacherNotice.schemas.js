import { z } from "zod";

const uuid = z.string().uuid();
const optionalUuid = z.union([z.literal(""), uuid]);
const containsUnsupportedControlCharacter = (value, allowedCodes = []) => {
  const allowed = new Set(allowedCodes);
  return [...value].some((character) => {
    const code = character.codePointAt(0);
    return (code <= 31 || code === 127) && !allowed.has(code);
  });
};

export const tenantTeacherNoticeTargets = Object.freeze([
  "WHOLE_CLASS",
  "INDIVIDUAL_STUDENTS",
  "ALL_MY_CLASSES",
]);

export const tenantTeacherNoticeFormSchema = z
  .object({
    targetType: z.enum(tenantTeacherNoticeTargets),
    classSectionId: optionalUuid,
    studentUserIds: z
      .array(uuid)
      .max(250)
      .refine((ids) => new Set(ids).size === ids.length, {
        message: "Each student can be selected only once.",
      }),
    subject: z
      .string()
      .trim()
      .min(2)
      .max(180)
      .refine((value) => !containsUnsupportedControlCharacter(value), {
        message: "Use plain text without control characters.",
      }),
    urgent: z.boolean(),
    body: z
      .string()
      .trim()
      .min(1)
      .max(5000)
      .refine(
        (value) => !containsUnsupportedControlCharacter(value, [9, 10, 13]),
        { message: "The message contains unsupported control characters." },
      ),
  })
  .strict()
  .superRefine((values, context) => {
    if (
      ["WHOLE_CLASS", "INDIVIDUAL_STUDENTS"].includes(values.targetType) &&
      !values.classSectionId
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Select one of your current mapped classes.",
        path: ["classSectionId"],
      });
    }
    if (values.targetType === "ALL_MY_CLASSES" && values.classSectionId) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "All my classes cannot be combined with one class.",
        path: ["classSectionId"],
      });
    }
    if (
      values.targetType === "INDIVIDUAL_STUDENTS" &&
      values.studentUserIds.length === 0
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Select at least one current student.",
        path: ["studentUserIds"],
      });
    }
    if (
      values.targetType !== "INDIVIDUAL_STUDENTS" &&
      values.studentUserIds.length > 0
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Student selections apply only to an individual audience.",
        path: ["studentUserIds"],
      });
    }
  });
