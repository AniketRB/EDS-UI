import { z } from 'zod';

const uuid = z.string().uuid();

export const skillDefinitionSchema = z
  .object({
    skill: z
      .object({
        name: z.string().trim().min(2).max(120),
        category: z.string().trim().min(2).max(80),
        description: z.string().trim().max(1000).nullable().optional(),
        sortOrder: z.coerce.number().int().min(0).max(10000).default(0),
      })
      .strict(),
  })
  .strict();

export const studentSkillParamsSchema = z.object({ studentUserId: uuid, skillId: uuid }).strict();

export const studentSkillsParamsSchema = z.object({ studentUserId: uuid }).strict();

export const verifyStudentSkillSchema = z
  .object({
    skill: z
      .object({
        level: z.coerce.number().int().min(1).max(5),
        evidenceNote: z.string().trim().max(1000).nullable().optional(),
      })
      .strict(),
  })
  .strict();
