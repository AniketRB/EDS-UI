import { z } from 'zod';

const pagination = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
};

const commonFilters = {
  ...pagination,
  search: z.string().trim().max(160).optional(),
  status: z.enum(['INVITED', 'ACTIVE', 'INACTIVE', 'LOCKED', 'ARCHIVED']).optional(),
  classSectionId: z.string().uuid().optional(),
  sortDirection: z.enum(['asc', 'desc']).default('asc'),
};

export const studentDirectoryQuerySchema = z
  .object({
    ...commonFilters,
    gender: z.enum(['FEMALE', 'MALE', 'OTHER', 'NOT_DISCLOSED']).optional(),
    sortBy: z.enum(['NAME', 'ADMISSION_NO', 'ROLL_NO', 'GROWTH', 'LAST_LOGIN']).default('NAME'),
  })
  .strict();

export const facultyDirectoryQuerySchema = z
  .object({
    ...commonFilters,
    sortBy: z.enum(['NAME', 'EMPLOYEE_NO', 'JOINED_ON', 'LAST_LOGIN']).default('NAME'),
  })
  .strict();
