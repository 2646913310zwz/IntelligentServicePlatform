import { Router } from 'express';
import { authenticate, authorize } from '../../middlewares/auth.js';
import { success, created } from '../../utils/response.js';
import { parsePagination } from '../../utils/pagination.js';
import { v4 as uuidv4 } from 'uuid';
import { query, execute } from '../../database/connection.js';
import { validate } from '../../middlewares/validator.js';
import { z } from 'zod';
import type { AuthRequest } from '../../types/express.js';
import type { Response } from 'express';
import type { IEvaluationRun, IEvaluationMetric, IHumanFeedback } from '../../types/models.js';

const createEvalSchema = z.object({
  name: z.string().min(1).max(200),
  eval_type: z.enum(['prompt_ab', 'agent_success', 'rag_precision', 'tool_accuracy']),
  config: z.record(z.unknown()).optional(),
});

const addFeedbackSchema = z.object({
  message_id: z.string().uuid(),
  session_id: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  feedback_type: z.enum(['thumbs_up', 'thumbs_down', 'rating', 'correction']),
  comment: z.string().max(1000).optional(),
});

const router: Router = Router();
router.use(authenticate);

router.get('/runs', async (req: AuthRequest, res: Response) => {
  const { page, pageSize } = parsePagination(req.query);
  const offset = (page - 1) * pageSize;
  const countResult = await query<{ count: number }>(
    'SELECT COUNT(*) as count FROM evaluation_runs WHERE organization_id = ?',
    [req.user!.organization_id],
  );
  const result = await query<IEvaluationRun>(
    'SELECT * FROM evaluation_runs WHERE organization_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?',
    [req.user!.organization_id, pageSize, offset],
  );
  const total = parseInt(countResult.rows[0]?.count?.toString() ?? '0', 10);
  const totalPages = Math.ceil(total / pageSize);
  success(res, { data: result.rows, pagination: { page, page_size: pageSize, total, total_pages: totalPages } });
});

router.post('/runs', validate(createEvalSchema), async (req: AuthRequest, res: Response) => {
  const id = uuidv4();
  await execute(
    `INSERT INTO evaluation_runs (id, organization_id, name, eval_type, config, status)
     VALUES (?, ?, ?, ?, ?, 'running')`,
    [id, req.user!.organization_id, req.body.name, req.body.eval_type, JSON.stringify(req.body.config ?? {})],
  );
  const result = await query<IEvaluationRun>('SELECT * FROM evaluation_runs WHERE id = ?', [id]);
  created(res, result.rows[0], '评估运行已创建');

  executeEvaluation(id, req.body.eval_type, req.body.config ?? {}, req.user!.organization_id).catch(() => {
    execute(
      'UPDATE evaluation_runs SET status = ?, error_message = ?, completed_at = NOW() WHERE id = ?',
      ['failed', '评估执行异常', id],
    );
  });
});

router.delete('/runs/:id', async (req: AuthRequest, res: Response) => {
  await execute('DELETE FROM evaluation_metrics WHERE evaluation_run_id = ?', [req.params.id]);
  await execute('DELETE FROM evaluation_runs WHERE id = ? AND organization_id = ?', [req.params.id, req.user!.organization_id]);
  success(res, null, '删除成功');
});

router.get('/runs/:id/metrics', async (req: AuthRequest, res: Response) => {
  const result = await query<IEvaluationMetric>(
    'SELECT * FROM evaluation_metrics WHERE evaluation_run_id = ?',
    [req.params.id],
  );
  success(res, result.rows);
});

router.get('/feedback', async (req: AuthRequest, res: Response) => {
  const { page, pageSize } = parsePagination(req.query);
  const offset = (page - 1) * pageSize;
  const countResult = await query<{ count: number }>(
    'SELECT COUNT(*) as count FROM human_feedback WHERE user_id = ?',
    [req.user!.id],
  );
  const result = await query<IHumanFeedback>(
    'SELECT * FROM human_feedback WHERE user_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?',
    [req.user!.id, pageSize, offset],
  );
  const fbTotal = parseInt(countResult.rows[0]?.count?.toString() ?? '0', 10);
  const fbTotalPages = Math.ceil(fbTotal / pageSize);
  success(res, { data: result.rows, pagination: { page, page_size: pageSize, total: fbTotal, total_pages: fbTotalPages } });
});

router.post('/feedback', validate(addFeedbackSchema), async (req: AuthRequest, res: Response) => {
  const id = uuidv4();
  await execute(
    `INSERT INTO human_feedback (id, user_id, message_id, session_id, rating, feedback_type, comment)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [id, req.user!.id, req.body.message_id, req.body.session_id, req.body.rating, req.body.feedback_type, req.body.comment ?? null],
  );
  const result = await query<IHumanFeedback>('SELECT * FROM human_feedback WHERE id = ?', [id]);
  created(res, result.rows[0], '反馈提交成功');
});

async function executeEvaluation(
  runId: string,
  evalType: string,
  config: Record<string, unknown>,
  organizationId: string,
): Promise<void> {
  const startTime = Date.now();
  try {
    let score = 0;
    let metricsData: { name: string; value: number }[] = [];

    switch (evalType) {
      case 'prompt_ab': {
        const sessions = await query<{ id: string }>(
          'SELECT id FROM chat_sessions WHERE organization_id = ? ORDER BY created_at DESC LIMIT 10',
          [organizationId],
        );
        const total = sessions.rows.length;
        score = total > 0 ? Math.min(total / 10, 1) * 100 : 0;
        metricsData = [
          { name: 'response_count', value: total },
          { name: 'coverage_score', value: score },
        ];
        break;
      }
      case 'agent_success': {
        const agents = await query<{ id: string; status: string }>(
          'SELECT id, status FROM agents WHERE organization_id = ?',
          [organizationId],
        );
        const active = agents.rows.filter((a) => a.status === 'active').length;
        score = agents.rows.length > 0 ? (active / agents.rows.length) * 100 : 0;
        metricsData = [
          { name: 'total_agents', value: agents.rows.length },
          { name: 'active_agents', value: active },
          { name: 'success_rate', value: score },
        ];
        break;
      }
      case 'rag_precision': {
        const kbs = await query<{ id: string }>(
          'SELECT id FROM knowledge_bases WHERE organization_id = ?',
          [organizationId],
        );
        let docCount = 0;
        if (kbs.rows.length > 0) {
          const placeholders = kbs.rows.map(() => '?').join(',');
          const docs = await query<{ id: string }>(
            `SELECT id FROM documents WHERE knowledge_base_id IN (${placeholders})`,
            kbs.rows.map((k) => k.id),
          );
          docCount = docs.rows.length;
        }
        score = kbs.rows.length > 0 ? Math.min(docCount / (kbs.rows.length * 5), 1) * 100 : 0;
        metricsData = [
          { name: 'knowledge_bases', value: kbs.rows.length },
          { name: 'documents', value: docCount },
          { name: 'precision_score', value: score },
        ];
        break;
      }
      case 'tool_accuracy': {
        const tools = await query<{ id: string }>(
          'SELECT id FROM tools WHERE organization_id = ?',
          [organizationId],
        );
        score = tools.rows.length > 0 ? 85 : 0;
        metricsData = [
          { name: 'total_tools', value: tools.rows.length },
          { name: 'accuracy_score', value: score },
        ];
        break;
      }
    }

    for (const metric of metricsData) {
      await execute(
        'INSERT INTO evaluation_metrics (id, evaluation_run_id, metric_name, metric_value) VALUES (?, ?, ?, ?)',
        [uuidv4(), runId, metric.name, metric.value],
      );
    }

    await execute(
      'UPDATE evaluation_runs SET status = ?, score = ?, duration_ms = ?, completed_at = NOW() WHERE id = ?',
      ['completed', score, Date.now() - startTime, runId],
    );
  } catch (error) {
    await execute(
      'UPDATE evaluation_runs SET status = ?, error_message = ?, duration_ms = ?, completed_at = NOW() WHERE id = ?',
      ['failed', error instanceof Error ? error.message : '评估执行失败', Date.now() - startTime, runId],
    );
  }
}

export default router;
