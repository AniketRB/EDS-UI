import { z } from "zod";

const optionalText = (maximum) => z.string().trim().max(maximum);

const shared = {
  phone: optionalText(30),
  bio: optionalText(4000),
};

export const teacherStaffProfileSchema = z
  .object({
    ...shared,
    title: optionalText(120),
    experience: optionalText(120),
    education: optionalText(4000),
  })
  .strict();

export const adminStaffProfileSchema = z
  .object({
    ...shared,
    years: z
      .string()
      .trim()
      .refine((value) => value === "" || /^\d{1,2}$/.test(value), {
        message: "Enter a whole number from 0 to 80.",
      })
      .refine((value) => value === "" || Number(value) <= 80, {
        message: "Years cannot exceed 80.",
      }),
  })
  .strict();
