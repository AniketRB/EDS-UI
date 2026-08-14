import { z } from "zod";

export const echoCategories = Object.freeze([
  "SHOUTOUT",
  "REFLECTION",
  "ON_MY_MIND",
  "SUGGESTION",
]);

export const echoCategoryLabels = Object.freeze({
  SHOUTOUT: "Shoutout",
  REFLECTION: "Reflection",
  ON_MY_MIND: "On my mind",
  SUGGESTION: "Suggestion",
  FREE_THOUGHT: "Free thought",
});

export const echoSubmissionSchema = z
  .object({
    category: z.enum(echoCategories).default("REFLECTION"),
    text: z
      .string()
      .trim()
      .min(10, "Write at least 10 characters")
      .max(3000, "Keep your Echo to 3,000 characters or fewer"),
  })
  .strict();

export const buildEchoSubmissionBody = (value) => {
  const parsed = echoSubmissionSchema.parse(value);
  return { echo: { text: parsed.text, category: parsed.category } };
};
