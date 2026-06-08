import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.js';
import { success } from '../../utils/response.js';
import { query } from '../../database/connection.js';
import type { AuthRequest } from '../../types/express.js';
import type { Response } from 'express';

const router: Router = Router();
router.use(authenticate);

router.get('/dashboard', async (req: AuthRequest, res: Response) => {
  const orgId = req.user!.organization_id;

  const [sessionCount, messageCount, agentCount, workflowCount, kbCount, costSummary, latestCost] = await Promise.all([
    query<{ count: string }>('SELECT COUNT(*) as count FROM chat_sessions WHERE organization_id = ?', [orgId]),
    query<{ count: string }>('SELECT COUNT(*) as count FROM messages m JOIN chat_sessions s ON m.session_id = s.id WHERE s.organization_id = ?', [orgId]),
    query<{ count: string }>('SELECT COUNT(*) as count FROM agents WHERE organization_id = ?', [orgId]),
    query<{ count: string }>('SELECT COUNT(*) as count FROM workflows WHERE organization_id = ?', [orgId]),
    query<{ count: string }>('SELECT COUNT(*) as count FROM knowledge_bases WHERE organization_id = ?', [orgId]),
    query<{ total_tokens: string; total_cost: string }>(
      `SELECT COALESCE(SUM(total_tokens), 0) as total_tokens, COALESCE(SUM(cost), 0) as total_cost
       FROM llm_cost_logs WHERE organization_id = ? AND created_at > DATE_SUB(NOW(), INTERVAL 30 DAY)`,
      [orgId],
    ),
    // 兜底：30 天内若没有任何 cost，回退取该组织最近一次的成本，让仪表盘有值
    query<{ total_tokens: string; total_cost: string; created_at: Date }>(
      `SELECT total_tokens, cost as total_cost, created_at
       FROM llm_cost_logs WHERE organization_id = ?
       ORDER BY created_at DESC LIMIT 1`,
      [orgId],
    ),
  ]);

  const cost30dRaw = parseFloat(costSummary.rows[0]?.total_cost ?? '0');
  const tokens30dRaw = parseInt(costSummary.rows[0]?.total_tokens ?? '0', 10);

  // 如果 30 天窗口为空，但组织历史上至少有过一次调用，则用最近一次的值兜底
  const fallbackActive = cost30dRaw === 0 && latestCost.rows.length > 0;
  const cost30d = fallbackActive ? parseFloat(latestCost.rows[0]?.total_cost ?? '0') : cost30dRaw;
  const tokens30d = fallbackActive ? parseInt(latestCost.rows[0]?.total_tokens ?? '0', 10) : tokens30dRaw;

  success(res, {
    total_sessions: parseInt(sessionCount.rows[0]?.count ?? '0', 10),
    total_messages: parseInt(messageCount.rows[0]?.count ?? '0', 10),
    total_agents: parseInt(agentCount.rows[0]?.count ?? '0', 10),
    total_workflows: parseInt(workflowCount.rows[0]?.count ?? '0', 10),
    total_knowledge_bases: parseInt(kbCount.rows[0]?.count ?? '0', 10),
    tokens_30d: tokens30d,
    cost_30d: cost30d,
    // 附带诊断字段（不破坏前端类型，前端忽略即可）
    cost_window: '30d',
    cost_fallback_used: fallbackActive,
  });
});

router.get('/daily-usage', async (req: AuthRequest, res: Response) => {
  const orgId = req.user!.organization_id;
  // 生成近 30 天的完整日期序列（包含没有数据的日期），再 LEFT JOIN 真实数据
  const result = await query<{ date: string; tokens: number | null; cost: number | null }>(
    `SELECT
       d.date AS date,
       COALESCE(SUM(l.total_tokens), 0) AS tokens,
       COALESCE(SUM(l.cost), 0) AS cost
     FROM (
       SELECT DATE_SUB(CURDATE(), INTERVAL n DAY) AS date
       FROM (
         SELECT 0 AS n UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3
         UNION ALL SELECT 4 UNION ALL SELECT 5 UNION ALL SELECT 6 UNION ALL SELECT 7
         UNION ALL SELECT 8 UNION ALL SELECT 9 UNION ALL SELECT 10 UNION ALL SELECT 11
         UNION ALL SELECT 12 UNION ALL SELECT 13 UNION ALL SELECT 14 UNION ALL SELECT 15
         UNION ALL SELECT 16 UNION ALL SELECT 17 UNION ALL SELECT 18 UNION ALL SELECT 19
         UNION ALL SELECT 20 UNION ALL SELECT 21 UNION ALL SELECT 22 UNION ALL SELECT 23
         UNION ALL SELECT 24 UNION ALL SELECT 25 UNION ALL SELECT 26 UNION ALL SELECT 27
         UNION ALL SELECT 28 UNION ALL SELECT 29
       ) AS days
     ) d
     LEFT JOIN llm_cost_logs l
       ON l.organization_id = ?
      AND DATE(l.created_at) = d.date
     GROUP BY d.date
     ORDER BY d.date ASC`,
    [orgId],
  );

  // 兜底：如果上面 30 天的查询一个日期都没出来（极端情况），用旧 SQL 再查一次实际有数据的日期
  if (result.rows.length === 0) {
    const fallback = await query<{ date: string; tokens: string; cost: string }>(
      `SELECT DATE(created_at) as date, SUM(total_tokens) as tokens, SUM(cost) as cost
       FROM llm_cost_logs WHERE organization_id = ?
       GROUP BY DATE(created_at) ORDER BY date ASC`,
      [orgId],
    );
    success(res, fallback.rows.map((r) => ({
      date: typeof r.date === 'string' ? r.date : new Date(r.date as unknown as string).toISOString().slice(0, 10),
      tokens: parseInt(r.tokens ?? '0', 10),
      cost: parseFloat(r.cost ?? '0'),
    })));
    return;
  }

  success(res, result.rows.map((r) => ({
    date: typeof r.date === 'string' ? r.date : new Date(r.date as unknown as string).toISOString().slice(0, 10),
    tokens: typeof r.tokens === 'number' ? r.tokens : parseInt(String(r.tokens ?? '0'), 10),
    cost: typeof r.cost === 'number' ? r.cost : parseFloat(String(r.cost ?? '0')),
  })));
});

router.get('/model-usage', async (req: AuthRequest, res: Response) => {
  const result = await query<{ model: string; count: string; tokens: string; cost: string }>(
    `SELECT model, COUNT(*) as count, SUM(total_tokens) as tokens, SUM(cost) as cost
     FROM llm_cost_logs WHERE organization_id = ? AND created_at > DATE_SUB(NOW(), INTERVAL 30 DAY)
     GROUP BY model ORDER BY tokens DESC`,
    [req.user!.organization_id],
  );
  success(res, result.rows.map((r) => ({
    model: r.model,
    count: parseInt(r.count ?? '0', 10),
    tokens: parseInt(r.tokens ?? '0', 10),
    cost: parseFloat(r.cost ?? '0'),
  })));
});

router.get('/top-questions', async (req: AuthRequest, res: Response) => {
  const result = await query<{ content: string; count: string }>(
    `SELECT content, COUNT(*) as count FROM messages
     WHERE session_id IN (SELECT id FROM chat_sessions WHERE organization_id = ?)
     AND role = 'user' AND LENGTH(content) < 200
     GROUP BY content ORDER BY count DESC LIMIT 20`,
    [req.user!.organization_id],
  );
  success(res, result.rows.map((r) => ({
    content: r.content,
    count: parseInt(r.count ?? '0', 10),
  })));
});

router.get('/hit-rate', async (req: AuthRequest, res: Response) => {
  const kbResult = await query<{ id: string; name: string }>(
    'SELECT id, name FROM knowledge_bases WHERE organization_id = ?',
    [req.user!.organization_id],
  );

  const kbStats = await Promise.all(
    kbResult.rows.map(async (kb) => {
      const stats = await query<{ doc_count: string; chunk_count: string }>(
        `SELECT COUNT(DISTINCT d.id) as doc_count, COUNT(dc.id) as chunk_count
         FROM documents d LEFT JOIN document_chunks dc ON d.id = dc.document_id
         WHERE d.knowledge_base_id = ?`,
        [kb.id],
      );
      return {
        id: kb.id,
        name: kb.name,
        document_count: parseInt(stats.rows[0]?.doc_count ?? '0', 10),
        chunk_count: parseInt(stats.rows[0]?.chunk_count ?? '0', 10),
      };
    }),
  );

  success(res, kbStats);
});

export default router;
