import { z } from 'zod';

/**
 * Normalizes email addresses at the validation boundary so lookups and
 * uniqueness checks treat mixed-case or padded inputs consistently.
 */
const normalizedEmailSchema = z
  .string({ required_error: 'Email is required' })
  .trim()
  .email('Invalid email address')
  .transform((value) => value.toLowerCase());

/**
 * Registration payload schema. Unknown fields such as client-supplied `role`
 * are stripped by Zod to prevent privilege escalation during sign-up.
 */
export const registerSchema = z.object({
  name: z
    .string({ required_error: 'Name is required' })
    .trim()
    .min(1, 'Name is required')
    .max(100, 'Name must be at most 100 characters'),
  email: normalizedEmailSchema,
  password: z
    .string({ required_error: 'Password is required' })
    .min(6, 'Password must be at least 6 characters'),
});

export const loginSchema = z.object({
  email: normalizedEmailSchema,
  password: z
    .string({ required_error: 'Password is required' })
    .min(1, 'Password is required'),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
