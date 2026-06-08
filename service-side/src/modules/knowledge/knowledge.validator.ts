import { z } from 'zod';

export const createKnowledgeBaseSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().optional(),
  chunk_size: z.number().int().min(100).max(4000).optional(),
  chunk_overlap: z.number().int().min(0).max(1000).optional(),
});

export const updateKnowledgeBaseSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().optional(),
  chunk_size: z.number().int().min(100).max(4000).optional(),
  chunk_overlap: z.number().int().min(0).max(1000).optional(),
});

export const askKnowledgeBaseSchema = z.object({
  question: z.string().min(1).max(5000),
  top_k: z.number().int().min(1).max(20).optional(),
  stream: z.boolean().optional(),
});
