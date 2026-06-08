import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.js';
import { success, created } from '../../utils/response.js';
import { parsePagination } from '../../utils/pagination.js';
import { AppError } from '../../middlewares/errorHandler.js';
import { v4 as uuidv4 } from 'uuid';
import { query, execute } from '../../database/connection.js';
import { validate } from '../../middlewares/validator.js';
import { z } from 'zod';
import { generateEmbedding } from '../../services/ai/aiService.js';
import type { AuthRequest } from '../../types/express.js';
import type { Response, NextFunction } from 'express';
import type { IUserMemory, IPaginatedResponse } from '../../types/models.js';

const createMemorySchema = z.object({
  memory_type: z.enum(['preference', 'fact', 'summary', 'episode']),
  content: z.string().min(1).max(5000),
  importance: z.number().min(0).max(10).optional(),
  metadata: z.record(z.unknown()).optional(),
});

const searchMemorySchema = z.object({
  query: z.string().min(1).max(1000),
  top_k: z.number().int().min(1).max(20).optional(),
});

const router: Router = Router();
router.use(authenticate);

router.get('/', async (req: AuthRequest, res: Response) => {
  const { page, pageSize } = parsePagination(req.query);
  const offset = (page - 1) * pageSize;
  const [dataRes, countRes] = await Promise.all([
    query<IUserMemory>('SELECT * FROM user_memory WHERE user_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?', [req.user!.id, pageSize, offset]),
    query<{ count: string }>('SELECT COUNT(*) as count FROM user_memory WHERE user_id = ?', [req.user!.id]),
  ]);
  const total = parseInt(countRes.rows[0]?.count ?? '0', 10);
  success(res, { data: dataRes.rows, pagination: { page, page_size: pageSize, total, total_pages: Math.ceil(total / pageSize) } });
});

router.post('/', validate(createMemorySchema), async (req: AuthRequest, res: Response) => {
  const id = uuidv4();
  let embeddingJson: string | null = null;
  try {
    const embedding = await generateEmbedding(req.body.content);
    embeddingJson = JSON.stringify(embedding);
  } catch { /* embedding generation failed, store without embedding */ }
  await execute(
    `INSERT INTO user_memory (id, user_id, organization_id, memory_type, content, embedding, importance, metadata)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, req.user!.id, req.user!.organization_id, req.body.memory_type, req.body.content, embeddingJson, req.body.importance ?? 5, JSON.stringify(req.body.metadata ?? {})],
  );
  const result = await query<IUserMemory>('SELECT * FROM user_memory WHERE id = ?', [id]);
  created(res, result.rows[0], '记忆创建成功');
});

router.post('/search', validate(searchMemorySchema), async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { query: searchQuery, top_k } = req.body as { query: string; top_k?: number };
    const k = top_k ?? 10;

    const embedding = await generateEmbedding(searchQuery);
    const results = await query<IUserMemory>(
      `SELECT * FROM user_memory WHERE user_id = ? AND embedding IS NOT NULL ORDER BY created_at DESC LIMIT 100`,
      [req.user!.id],
    );

    const { cosineSimilarity } = await import('../../services/ai/aiService.js');

    const scored = results.rows
      .map((memory) => {
        let embeddingArr: number[] = [];
        if (memory.embedding) {
          try {
            embeddingArr = typeof memory.embedding === 'string' ? JSON.parse(memory.embedding) : memory.embedding;
          } catch { /* invalid embedding */ }
        }
        return {
          memory,
          score: embeddingArr.length > 0 ? cosineSimilarity(embedding, embeddingArr) : 0,
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, k);

    if (scored.length > 0) {
      success(res, scored.map((s) => ({ ...s.memory, similarity_score: s.score })));
      return;
    }

    const keywordResults = await query<IUserMemory>(
      `SELECT * FROM user_memory WHERE user_id = ? AND (content LIKE ?) ORDER BY importance DESC LIMIT ?`,
      [req.user!.id, `%${searchQuery}%`, k],
    );
    success(res, keywordResults.rows);
  } catch (error) {
    next(error);
  }
});

const updateMemorySchema = z.object({
  content: z.string().min(1).max(5000).optional(),
  importance: z.number().min(0).max(10).optional(),
  memory_type: z.enum(['preference', 'fact', 'summary', 'episode']).optional(),
});

router.put('/:id', validate(updateMemorySchema), async (req: AuthRequest, res: Response) => {
  const fields: string[] = [];
  const values: unknown[] = [];
  for (const [key, value] of Object.entries(req.body)) {
    if (value !== undefined) {
      fields.push(`${key} = ?`);
      values.push(value);
    }
  }
  if (fields.length > 0) {
    fields.push('updated_at = NOW()');
    values.push(req.params.id, req.user!.id);
    await execute(`UPDATE user_memory SET ${fields.join(', ')} WHERE id = ? AND user_id = ?`, values);
  }
  success(res, null, '更新成功');
});

router.delete('/:id', async (req: AuthRequest, res: Response) => {
  await execute('DELETE FROM user_memory WHERE id = ? AND user_id = ?', [req.params.id, req.user!.id]);
  success(res, null, '删除成功');
});

export default router;
