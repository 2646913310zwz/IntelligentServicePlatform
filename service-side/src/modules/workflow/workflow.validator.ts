import { z } from 'zod';

export const workflowNodeSchema = z.object({
  id: z.string(),
  type: z.enum(['input', 'llm', 'retriever', 'tool', 'condition', 'output']),
  label: z.string().min(1),
  config: z.record(z.unknown()).default({}),
  position: z.object({ x: z.number(), y: z.number() }),
});

export const workflowEdgeSchema = z.object({
  id: z.string(),
  source: z.string(),
  target: z.string(),
  condition: z.string().optional(),
  label: z.string().optional(),
});

export const createWorkflowSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  graph: z.object({
    nodes: z.array(workflowNodeSchema),
    edges: z.array(workflowEdgeSchema),
  }),
  max_tokens: z.number().int().min(100).optional(),
  max_steps: z.number().int().min(1).max(100).optional(),
});

export const updateWorkflowSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().max(2000).optional(),
  graph: z.object({
    nodes: z.array(workflowNodeSchema),
    edges: z.array(workflowEdgeSchema),
  }).optional(),
  max_tokens: z.number().int().min(100).optional(),
  max_steps: z.number().int().min(1).max(100).optional(),
  status: z.enum(['draft', 'active', 'archived']).optional(),
});

export const executeWorkflowSchema = z.object({
  input: z.record(z.unknown()).default({}),
});
