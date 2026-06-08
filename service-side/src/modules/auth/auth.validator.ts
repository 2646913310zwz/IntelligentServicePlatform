import { z } from 'zod';

export const registerSchema = z.object({
  username: z.string().min(3).max(50),
  email: z.string().email(),
  password: z.string().min(8).max(100),
  display_name: z.string().min(1).max(100),
  organization_name: z.string().min(1).max(200),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string(),
});

export const updateProfileSchema = z.object({
  display_name: z.string().min(1).max(100).optional(),
  avatar_url: z.string().url().optional().or(z.literal('')),
});

export const changePasswordSchema = z.object({
  current_password: z.string(),
  new_password: z.string().min(8).max(100),
});
