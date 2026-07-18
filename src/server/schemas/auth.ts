import { z } from "zod";

const password = z.string().min(8).max(72);

export const registerSchema = z.object({
  username: z.string().trim().min(3).max(30).regex(/^[a-zA-Z0-9_]+$/),
  email: z.email().transform((value) => value.toLowerCase()),
  password,
});

export const loginSchema = z.object({
  email: z.email().transform((value) => value.toLowerCase()),
  password,
});
