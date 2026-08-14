import { z } from "zod";

export const tenantAuditActions = Object.freeze([
  "CREATE",
  "UPDATE",
  "DELETE",
  "LOGIN",
  "LOGOUT",
  "VIEW",
  "APPROVE",
  "DECLINE",
  "ESCALATE",
  "RECALCULATE",
  "IMPERSONATE",
  "EXPORT",
]);

export const tenantAuditFilterDefaults = Object.freeze({
  action: "ALL",
  entityType: "",
  from: "",
  to: "",
});

const optionalDateTimeLocal = z
  .string()
  .refine(
    (value) => value === "" || Number.isFinite(new Date(value).getTime()),
    "Enter a valid date and time"
  );

export const tenantAuditFilterSchema = z
  .object({
    action: z.enum(["ALL", ...tenantAuditActions]),
    entityType: z
      .string()
      .trim()
      .max(120, "Entity type must be 120 characters or fewer"),
    from: optionalDateTimeLocal,
    to: optionalDateTimeLocal,
  })
  .strict()
  .refine(
    (values) =>
      !values.from ||
      !values.to ||
      new Date(values.from).getTime() <= new Date(values.to).getTime(),
    { path: ["to"], message: "End time must be after the start time" }
  );
