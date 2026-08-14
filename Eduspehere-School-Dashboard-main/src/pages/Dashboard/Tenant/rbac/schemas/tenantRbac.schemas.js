import { z } from "zod";

const uuid = z.string().uuid();
const uniqueIds = (ids) => new Set(ids).size === ids.length;
const optionalLocalDateTime = z.union([
  z.literal(""),
  z.string().refine((value) => !Number.isNaN(new Date(value).getTime()), {
    message: "Enter a valid date and time.",
  }),
]);

export const tenantCustomRoleSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    description: z.string().trim().max(1000),
    permissionIds: z
      .array(uuid)
      .max(100)
      .refine(uniqueIds, "Permissions must be unique."),
  })
  .strict();

export const tenantRolePermissionSchema = z
  .object({
    permissionIds: z
      .array(uuid)
      .max(100)
      .refine(uniqueIds, "Permissions must be unique."),
  })
  .strict();

export const tenantRoleAssignmentSchema = z
  .object({
    roleId: uuid,
    startsAt: optionalLocalDateTime,
    endsAt: optionalLocalDateTime,
  })
  .strict()
  .refine(
    ({ startsAt, endsAt }) =>
      !endsAt ||
      !startsAt ||
      new Date(endsAt).getTime() > new Date(startsAt).getTime(),
    { path: ["endsAt"], message: "End time must be after the start time." },
  );

export const tenantPermissionOverrideSchema = z
  .object({
    permissionId: uuid,
    allowed: z.boolean(),
    reason: z.string().trim().min(3).max(500),
  })
  .strict();
