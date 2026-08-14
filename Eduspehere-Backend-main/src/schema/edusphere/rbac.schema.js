import { z } from 'zod';

const uuid = z.string().uuid();
const page = z.coerce.number().int().min(1).default(1);
const limit = z.coerce.number().int().min(1).max(100).default(20);
const uniqueIds = (ids) => new Set(ids).size === ids.length;

export const listRolesQuerySchema = z
  .object({
    page,
    limit,
    search: z.string().trim().min(1).max(120).optional(),
  })
  .strict();

export const listPermissionsQuerySchema = z
  .object({
    page,
    limit,
    search: z.string().trim().min(1).max(120).optional(),
    module: z.string().trim().min(1).max(80).optional(),
  })
  .strict();

export const schoolParamsSchema = z.object({ schoolId: uuid }).strict();
export const roleParamsSchema = z.object({ roleId: uuid }).strict();
export const schoolRoleParamsSchema = z.object({ schoolId: uuid, roleId: uuid }).strict();
export const permissionParamsSchema = z.object({ permissionId: uuid }).strict();
export const schoolPermissionParamsSchema = z
  .object({ schoolId: uuid, permissionId: uuid })
  .strict();
export const userAccessParamsSchema = z.object({ userId: uuid }).strict();
export const schoolUserAccessParamsSchema = z.object({ schoolId: uuid, userId: uuid }).strict();
export const userPermissionOverrideParamsSchema = z
  .object({ userId: uuid, permissionId: uuid })
  .strict();
export const schoolUserPermissionOverrideParamsSchema = z
  .object({ schoolId: uuid, userId: uuid, permissionId: uuid })
  .strict();

const permissionIds = z.array(uuid).max(100).refine(uniqueIds, 'permissionIds must be unique');

export const createCustomRoleSchema = z
  .object({
    role: z
      .object({
        name: z.string().trim().min(2).max(120),
        description: z.string().trim().min(1).max(1000).nullable().optional(),
        permissionIds: permissionIds.default([]),
      })
      .strict(),
  })
  .strict();

export const replaceRolePermissionsSchema = z
  .object({
    permissionIds,
  })
  .strict();

const dateTime = z.string().datetime({ offset: true });

export const assignUserRoleSchema = z
  .object({
    roleId: uuid,
    startsAt: dateTime.optional(),
    endsAt: dateTime.nullable().optional(),
  })
  .strict()
  .refine(
    (assignment) =>
      !assignment.endsAt ||
      !assignment.startsAt ||
      new Date(assignment.endsAt).getTime() > new Date(assignment.startsAt).getTime(),
    {
      message: 'endsAt must be after startsAt',
      path: ['endsAt'],
    },
  );

export const setUserPermissionOverrideSchema = z
  .object({
    allowed: z.boolean(),
    reason: z.string().trim().min(3).max(500),
  })
  .strict();
