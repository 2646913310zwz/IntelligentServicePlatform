import { z } from 'zod';

export const createToolSchema = z.object({
  name: z.string().min(1, '标识名不能为空').max(100).regex(/^[a-z0-9_]+$/, '标识名只能包含小写字母、数字和下划线（如 tool_name）'),
  display_name: z.string().min(1, '显示名称不能为空').max(200),
  description: z.string().max(1000).optional(),
  tool_type: z.enum(['sql_query', 'http_api', 'email', 'ticket', 'custom']),
  config: z.record(z.unknown()).default({}),
  input_schema: z.record(z.string()).optional(),
  output_schema: z.record(z.string()).optional(),
  enabled: z.boolean().optional(),
});

export const updateToolSchema = z.object({
  display_name: z.string().min(1).max(200).optional(),
  description: z.string().optional(),
  config: z.record(z.unknown()).optional(),
  input_schema: z.record(z.string()).optional(),
  output_schema: z.record(z.string()).optional(),
  enabled: z.boolean().optional(),
});

export const executeToolSchema = z.object({
  params: z.record(z.unknown()).default({}),
});
