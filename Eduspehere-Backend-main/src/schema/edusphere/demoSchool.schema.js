import { z } from 'zod';
import { DEMO_RESET_CONFIRMATION } from '@/domain/demo/demoSchoolDataset.js';

export const createDemoSchoolSchema = z.object({}).strict();

export const demoSchoolParamsSchema = z
  .object({
    schoolId: z.string().uuid(),
  })
  .strict();

export const resetDemoSchoolSchema = z
  .object({
    confirmation: z.literal(DEMO_RESET_CONFIRMATION),
  })
  .strict();
