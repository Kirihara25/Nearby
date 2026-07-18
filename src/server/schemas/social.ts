import { z } from "zod";

export const commentSchema = z.object({ content: z.string().trim().min(1).max(500) });
export const commentIdSchema = z.uuid();
export const paginationSchema = z.object({
  cursor: z.string().min(1).max(512).regex(/^[A-Za-z0-9_-]+$/).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
