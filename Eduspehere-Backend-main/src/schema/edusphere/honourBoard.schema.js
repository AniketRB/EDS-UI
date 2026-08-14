import { z } from 'zod';

const uuid = z.string().uuid();

export const honourBoardHouseParamsSchema = z.object({ houseId: uuid }).strict();

export const honourBoardLeaderParamsSchema = z.object({ studentId: uuid }).strict();

export const addHousePointsSchema = z
  .object({
    points: z.coerce.number().int().min(1).max(10_000),
    reason: z.string().trim().min(3).max(500),
  })
  .strict();

export const featureGrowthLeaderSchema = z.object({ cycleId: uuid }).strict();
