import { z } from 'zod';

export const createSessionSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  agent_id: z.string().uuid().optional().or(z.literal('')),
  workflow_id: z.string().uuid().optional().or(z.literal('')),
});

export const sendMessageSchema = z.object({
  content: z.string().min(1).max(10000),
  stream: z.boolean().optional().default(false),
});
