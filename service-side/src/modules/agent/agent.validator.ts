import { z } from 'zod';

export const createAgentSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  system_prompt: z.string().min(1).max(10000),
  model: z.string().optional(),
  temperature: z.number().min(0).max(2).optional(),
  max_tokens: z.number().int().min(100).max(32000).optional(),
  max_iterations: z.number().int().min(1).max(20).optional(),
  tools: z.array(z.string()).optional(),
  knowledge_bases: z.array(z.string()).optional(),
  memory_enabled: z.boolean().optional(),
  safety_enabled: z.boolean().optional(),
});

export const updateAgentSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().max(2000).optional(),
  system_prompt: z.string().max(10000).optional(),
  model: z.string().optional(),
  temperature: z.number().min(0).max(2).optional(),
  max_tokens: z.number().int().min(100).max(32000).optional(),
  max_iterations: z.number().int().min(1).max(20).optional(),
  tools: z.array(z.string()).optional(),
  knowledge_bases: z.array(z.string()).optional(),
  memory_enabled: z.boolean().optional(),
  safety_enabled: z.boolean().optional(),
  status: z.enum(['draft', 'active', 'archived']).optional(),
});

export const executeAgentSchema = z.object({
  query: z.string().min(1).max(10000),
  session_id: z.string().uuid().optional(),
  stream: z.boolean().optional(),
});
