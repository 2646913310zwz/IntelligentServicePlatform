import { Router } from 'express';
import { authenticate, authorize } from '../../middlewares/auth.js';
import { success } from '../../utils/response.js';
import { parsePagination } from '../../utils/pagination.js';
import { v4 as uuidv4 } from 'uuid';
import { query, execute } from '../../database/connection.js';
import type { AuthRequest } from '../../types/express.js';
import type { Response } from 'express';
import type { ICostLog, IUserQuota } from '../../types/models.js';

const router: Router = Router();
router.use(authenticate);

router.get('/logs', async (req: AuthRequest, res: Response) => {
  const { page, pageSize } = parsePagination(req.query);
  const offset = (page - 1) * pageSize;

  const [dataRes, countRes] = await Promise.all([
    query<ICostLog>(
      'SELECT * FROM llm_cost_logs WHERE organization_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?',
      [req.user!.organization_id, pageSize, offset],
    ),
    query<{ count: string }>(
      'SELECT COUNT(*) as count FROM llm_cost_logs WHERE organization_id = ?',
      [req.user!.organization_id],
    ),
  ]);

  const total = parseInt(countRes.rows[0]?.count ?? '0', 10);
  success(res, { data: dataRes.rows, pagination: { page, page_size: pageSize, total, total_pages: Math.ceil(total / pageSize) } });
});

router.get('/summary', async (req: AuthRequest, res: Response) => {
  const stats = await query<{
    total_tokens: string;
    total_cost: string;
    chat_count: string;
    agent_count: string;
    workflow_count: string;
  }>(
    `SELECT
       COALESCE(SUM(total_tokens), 0) as total_tokens,
       COALESCE(SUM(cost), 0) as total_cost,
       SUM(CASE WHEN resource_type = 'chat' THEN 1 ELSE 0 END) as chat_count,
       SUM(CASE WHEN resource_type = 'agent' THEN 1 ELSE 0 END) as agent_count,
       SUM(CASE WHEN resource_type = 'workflow' THEN 1 ELSE 0 END) as workflow_count
     FROM llm_cost_logs WHERE organization_id = ? AND created_at > DATE_SUB(NOW(), INTERVAL 30 DAY)`,
    [req.user!.organization_id],
  );

  const row = stats.rows[0];
  success(res, {
    total_tokens: parseInt(row?.total_tokens ?? '0', 10),
    total_cost: parseFloat(row?.total_cost ?? '0'),
    chat_count: parseInt(row?.chat_count ?? '0', 10),
    agent_count: parseInt(row?.agent_count ?? '0', 10),
    workflow_count: parseInt(row?.workflow_count ?? '0', 10),
  });
});

router.get('/quota', async (req: AuthRequest, res: Response) => {
  const result = await query<IUserQuota>(
    'SELECT * FROM user_quota WHERE user_id = ?',
    [req.user!.id],
  );

  // 首次访问时自动创建默认配额
  if (!result.rows[0]) {
    const id = uuidv4();
    await execute(
      `INSERT INTO user_quota (id, user_id, organization_id, daily_limit, monthly_limit, daily_used, monthly_used)
       VALUES (?, ?, ?, 100000, 3000000, 0, 0)`,
      [id, req.user!.id, req.user!.organization_id],
    );
    const created = await query<IUserQuota>(
      'SELECT * FROM user_quota WHERE id = ?', [id],
    );
    success(res, created.rows[0]);
    return;
  }

  success(res, result.rows[0]);
});

export default router;
