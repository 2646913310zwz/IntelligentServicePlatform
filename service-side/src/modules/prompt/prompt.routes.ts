import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.js';
import { success, created } from '../../utils/response.js';
import { parsePagination } from '../../utils/pagination.js';
import { v4 as uuidv4 } from 'uuid';
import { query, execute } from '../../database/connection.js';
import { validate } from '../../middlewares/validator.js';
import { z } from 'zod';
import type { AuthRequest } from '../../types/express.js';
import type { Response } from 'express';
import type { IPromptTemplate } from '../../types/models.js';

const createPromptSchema = z.object({
  name: z.string().min(1).max(200),
  content: z.string().min(1).max(10000),
  variables: z.array(z.string()).optional(),
});

const updatePromptSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  content: z.string().max(10000).optional(),
  variables: z.array(z.string()).optional(),
  is_published: z.boolean().optional(),
});

const router: Router = Router();
router.use(authenticate);

router.get('/', async (req: AuthRequest, res: Response) => {
  const { page, pageSize } = parsePagination(req.query);
  const offset = (page - 1) * pageSize;
  const countResult = await query<{ count: number }>(
    'SELECT COUNT(*) as count FROM prompt_templates WHERE organization_id = ?',
    [req.user!.organization_id],
  );
  const result = await query<IPromptTemplate>(
    'SELECT * FROM prompt_templates WHERE organization_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?',
    [req.user!.organization_id, pageSize, offset],
  );
  const total = parseInt(countResult.rows[0]?.count?.toString() ?? '0', 10);
  const totalPages = Math.ceil(total / pageSize);
  success(res, { data: result.rows, pagination: { page, page_size: pageSize, total, total_pages: totalPages } });
});

router.post('/', validate(createPromptSchema), async (req: AuthRequest, res: Response) => {
  const id = uuidv4();
  await execute(
    `INSERT INTO prompt_templates (id, organization_id, name, version, content, variables)
     VALUES (?, ?, ?, '1.0.0', ?, ?)`,
    [id, req.user!.organization_id, req.body.name, req.body.content, JSON.stringify(req.body.variables ?? [])],
  );
  const result = await query<IPromptTemplate>('SELECT * FROM prompt_templates WHERE id = ?', [id]);
  created(res, result.rows[0], 'Prompt模板创建成功');
});

router.get('/:id', async (req: AuthRequest, res: Response) => {
  const result = await query<IPromptTemplate>(
    'SELECT * FROM prompt_templates WHERE id = ? AND organization_id = ?',
    [req.params.id, req.user!.organization_id],
  );
  if (!result.rows[0]) {
    res.status(404).json({ success: false, error: { code: 'NOT_FOUND', detail: '模板不存在' } });
    return;
  }
  success(res, result.rows[0]);
});

router.put('/:id', validate(updatePromptSchema), async (req: AuthRequest, res: Response) => {
  const fields: string[] = [];
  const values: unknown[] = [];
  for (const [key, value] of Object.entries(req.body)) {
    if (value !== undefined) {
      fields.push(`${key} = ?`);
      values.push(Array.isArray(value) ? JSON.stringify(value) : value);
    }
  }
  if (fields.length > 0) {
    fields.push('updated_at = NOW()');
    values.push(req.params.id, req.user!.organization_id);
    await execute(
      `UPDATE prompt_templates SET ${fields.join(', ')} WHERE id = ? AND organization_id = ?`,
      values,
    );
  }
  success(res, null, '更新成功');
});

router.delete('/:id', async (req: AuthRequest, res: Response) => {
  await execute('DELETE FROM prompt_templates WHERE id = ? AND organization_id = ?', [req.params.id, req.user!.organization_id]);
  success(res, null, '删除成功');
});

router.post('/:id/render', async (req: AuthRequest, res: Response) => {
  const result = await query<IPromptTemplate>(
    'SELECT * FROM prompt_templates WHERE id = ? AND organization_id = ?',
    [req.params.id, req.user!.organization_id],
  );
  if (!result.rows[0]) {
    res.status(404).json({ success: false, error: { code: 'NOT_FOUND', detail: '模板不存在' } });
    return;
  }
  const template = result.rows[0];
  const variables = (req.body as Record<string, string>) ?? {};
  let rendered = template.content;
  for (const [key, value] of Object.entries(variables)) {
    rendered = rendered.replace(new RegExp(`\\{\\{${key}\\}\\}`, 'g'), value);
  }
  success(res, { rendered }, '渲染成功');
});

export default router;
