import { z } from "zod";

export const tenantWorkUpdateFormSchema = z
  .object({
    text: z
      .string()
      .trim()
      .min(1, "Work update text is required")
      .max(4000, "Work update must be 4000 characters or fewer"),
    sharedWithAdmin: z.boolean(),
    completed: z.boolean(),
  })
  .strict();

const optionalDateTime = z
  .string()
  .refine(
    (value) => value === "" || Number.isFinite(new Date(value).getTime()),
    "Enter a valid date and time"
  );

const dateRangeRefinement = (values) =>
  !values.from ||
  !values.to ||
  new Date(values.from).getTime() <= new Date(values.to).getTime();

export const sharedWorkUpdateFilterSchema = z
  .object({
    teacherName: z.string().trim().max(160),
    from: optionalDateTime,
    to: optionalDateTime,
  })
  .strict()
  .refine(dateRangeRefinement, {
    path: ["to"],
    message: "End time must be after the start time",
  });

export const ownWorkUpdateFilterSchema = z
  .object({
    completed: z.enum(["ALL", "true", "false"]),
    from: optionalDateTime,
    to: optionalDateTime,
  })
  .strict()
  .refine(dateRangeRefinement, {
    path: ["to"],
    message: "End time must be after the start time",
  });
