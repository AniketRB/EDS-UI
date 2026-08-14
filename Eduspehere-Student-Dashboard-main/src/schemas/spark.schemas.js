import { z } from "zod";

export const sparkResponseSchema = z
  .object({
    text: z.string().trim().max(2000).default(""),
    selectedOptionId: z.string().trim().max(64).default(""),
  })
  .strict()
  .refine((value) => Boolean(value.text) !== Boolean(value.selectedOptionId), {
    message: "Write a response or select one option",
    path: ["text"],
  })
  .refine((value) => !value.text || value.text.length >= 2, {
    message: "Write at least 2 characters",
    path: ["text"],
  });

export const buildSparkResponseBody = (value) => {
  const parsed = sparkResponseSchema.parse(value);
  return {
    response: parsed.selectedOptionId
      ? { selectedOptionId: parsed.selectedOptionId }
      : { text: parsed.text },
  };
};
