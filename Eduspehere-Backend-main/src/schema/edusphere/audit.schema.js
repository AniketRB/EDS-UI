import { z } from 'zod';

const auditActions = [
  'CREATE',
  'UPDATE',
  'DELETE',
  'LOGIN',
  'LOGOUT',
  'VIEW',
  'APPROVE',
  'DECLINE',
  'ESCALATE',
  'RECALCULATE',
  'IMPERSONATE',
  'EXPORT',
];
const dateTime = z.string().datetime({ offset: true });
export const auditParamsSchema = z.object({ auditId: z.string().uuid() }).strict();

export const listAuditQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    action: z.enum(auditActions).optional(),
    entityType: z.string().trim().min(1).max(120).optional(),
    from: dateTime.optional(),
    to: dateTime.optional(),
  })
  .strict()
  .refine(
    (query) =>
      !query.from || !query.to || new Date(query.from).getTime() <= new Date(query.to).getTime(),
    {
      message: 'from must be before or equal to to',
      path: ['to'],
    },
  );
