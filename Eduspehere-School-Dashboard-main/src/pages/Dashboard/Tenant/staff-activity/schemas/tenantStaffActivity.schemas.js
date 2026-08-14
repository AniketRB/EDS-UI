import { z } from "zod";

export const tenantStaffActivityFilterSchema = z
  .object({ search: z.string().trim().max(120) })
  .strict();
