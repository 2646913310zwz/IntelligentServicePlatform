import { Router } from 'express';
import { authenticate, authorize } from '../../middlewares/auth.js';
import { success, created } from '../../utils/response.js';
import { v4 as uuidv4 } from 'uuid';
import { query, execute } from '../../database/connection.js';
import { validate } from '../../middlewares/validator.js';
import { z } from 'zod';
import { checkContentSafety } from '../../services/safety/safetyService.js';
import type { AuthRequest } from '../../types/express.js';
import type { Response } from 'express';
import type { ISafetyRule } from '../../types/models.js';

const createRuleSchema = z.object({
  rule_type: z.enum(['prompt_injection', 'pii', 'content_filter', 'tool_permission']),
  pattern: z.string().optional(),
  action: z.enum(['block', 'warn', 'log', 'mask']),
  enabled: z.boolean().optional(),
});

const updateRuleSchema = z.object({
  pattern: z.string().optional(),
  action: z.enum(['block', 'warn', 'log', 'mask']).optional(),
  enabled: z.boolean().optional(),
});

const checkContentSchema = z.object({
  content: z.string().min(1),
  rule_types: z.array(z.enum(['prompt_injection', 'pii', 'content_filter', 'tool_permission'])).optional(),
});

const router: Router = Router();
router.use(authenticate);

router.get('/rules', async (req: AuthRequest, res: Response) => {
  const result = await query<ISafetyRule>(
    'SELECT * FROM safety_rules WHERE organization_id = ? ORDER BY created_at DESC',
    [req.user!.organization_id],
  );
  success(res, result.rows);
});

router.post('/rules', authorize('admin', 'super_admin'), validate(createRuleSchema), async (req: AuthRequest, res: Response) => {
  const id = uuidv4();
  await execute(
    `INSERT INTO safety_rules (id, organization_id, rule_type, pattern, action, enabled)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [id, req.user!.organization_id, req.body.rule_type, req.body.pattern ?? null, req.body.action, req.body.enabled ?? true],
  );
  const result = await query<ISafetyRule>('SELECT * FROM safety_rules WHERE id = ?', [id]);
  created(res, result.rows[0], '安全规则创建成功');
});

router.put('/rules/:id', authorize('admin', 'super_admin'), validate(updateRuleSchema), async (req: AuthRequest, res: Response) => {
  const fields: string[] = [];
  const values: unknown[] = [];
  for (const [key, value] of Object.entries(req.body)) {
    if (value !== undefined) {
      fields.push(`${key} = ?`);
      values.push(value);
    }
  }
  if (fields.length > 0) {
    values.push(req.params.id);
    await execute(`UPDATE safety_rules SET ${fields.join(', ')} WHERE id = ?`, values);
  }
  success(res, null, '更新成功');
});

router.delete('/rules/:id', authorize('admin', 'super_admin'), async (req: AuthRequest, res: Response) => {
  await execute('DELETE FROM safety_rules WHERE id = ? AND organization_id = ?', [req.params.id, req.user!.organization_id]);
  success(res, null, '删除成功');
});

router.post('/check', validate(checkContentSchema), async (req: AuthRequest, res: Response) => {
  const { content, rule_types } = req.body as { content: string; rule_types?: string[] };
  const result = await checkContentSafety(req.user!.organization_id, content, rule_types);
  success(res, result);
});

export default router;
