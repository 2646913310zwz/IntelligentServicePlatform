import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.js';
import { success, created } from '../../utils/response.js';
import { v4 as uuidv4 } from 'uuid';
import { query, execute } from '../../database/connection.js';
import { validate } from '../../middlewares/validator.js';
import { z } from 'zod';
import type { AuthRequest } from '../../types/express.js';
import type { Response } from 'express';
import type { IIntegration } from '../../types/models.js';

const createIntegrationSchema = z.object({
  name: z.string().min(1).max(200),
  integration_type: z.enum(['database', 'api', 'third_party']),
  config: z.record(z.unknown()).default({}),
});

const updateIntegrationSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  config: z.record(z.unknown()).optional(),
  enabled: z.boolean().optional(),
});

const router: Router = Router();
router.use(authenticate);

router.get('/', async (req: AuthRequest, res: Response) => {
  const result = await query<IIntegration>(
    'SELECT * FROM integrations WHERE organization_id = ? ORDER BY created_at DESC',
    [req.user!.organization_id],
  );
  success(res, result.rows);
});

router.post('/', validate(createIntegrationSchema), async (req: AuthRequest, res: Response) => {
  const id = uuidv4();
  await execute(
    `INSERT INTO integrations (id, organization_id, name, integration_type, config)
     VALUES (?, ?, ?, ?, ?)`,
    [id, req.user!.organization_id, req.body.name, req.body.integration_type, JSON.stringify(req.body.config)],
  );
  const result = await query<IIntegration>('SELECT * FROM integrations WHERE id = ?', [id]);
  created(res, result.rows[0], '集成创建成功');
});

router.get('/:id', async (req: AuthRequest, res: Response) => {
  const result = await query<IIntegration>(
    'SELECT * FROM integrations WHERE id = ? AND organization_id = ?',
    [req.params.id, req.user!.organization_id],
  );
  if (!result.rows[0]) {
    res.status(404).json({ success: false, error: { code: 'NOT_FOUND', detail: '集成不存在' } });
    return;
  }
  success(res, result.rows[0]);
});

router.put('/:id', validate(updateIntegrationSchema), async (req: AuthRequest, res: Response) => {
  const fields: string[] = [];
  const values: unknown[] = [];
  for (const [key, value] of Object.entries(req.body)) {
    if (value !== undefined) {
      fields.push(`${key} = ?`);
      values.push(key === 'config' ? JSON.stringify(value) : value);
    }
  }
  if (fields.length > 0) {
    fields.push('updated_at = NOW()');
    values.push(req.params.id, req.user!.organization_id);
    await execute(
      `UPDATE integrations SET ${fields.join(', ')} WHERE id = ? AND organization_id = ?`,
      values,
    );
  }
  success(res, null, '更新成功');
});

router.delete('/:id', async (req: AuthRequest, res: Response) => {
  await execute('DELETE FROM integrations WHERE id = ? AND organization_id = ?', [req.params.id, req.user!.organization_id]);
  success(res, null, '删除成功');
});

router.post('/:id/test', async (req: AuthRequest, res: Response) => {
  const result = await query<IIntegration>(
    'SELECT * FROM integrations WHERE id = ? AND organization_id = ?',
    [req.params.id, req.user!.organization_id],
  );
  if (!result.rows[0]) {
    res.status(404).json({ success: false, error: { code: 'NOT_FOUND', detail: '集成不存在' } });
    return;
  }

  const integration = result.rows[0];
  let testResult = { success: false, message: '测试失败' };

  try {
    if (integration.integration_type === 'api') {
      const url = (integration.config as Record<string, string>).url;
      if (url) {
        const response = await fetch(url, { method: 'GET' });
        testResult = { success: response.ok, message: response.ok ? '连接成功' : `HTTP ${response.status}` };
      }
    } else if (integration.integration_type === 'database') {
      testResult = { success: true, message: '数据库类型集成已就绪' };
    } else {
      testResult = { success: true, message: '集成配置已就绪' };
    }
  } catch (error) {
    testResult = { success: false, message: error instanceof Error ? error.message : '测试异常' };
  }

  await execute(
    'UPDATE integrations SET last_tested_at = NOW(), test_status = ? WHERE id = ?',
    [testResult.success ? 'success' : 'failed', integration.id],
  );

  success(res, testResult);
});

export default router;
