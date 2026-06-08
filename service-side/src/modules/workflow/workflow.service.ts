import { v4 as uuidv4 } from 'uuid';
import { query, execute } from '../../database/connection.js';
import { AppError } from '../../middlewares/errorHandler.js';
import { executeWorkflow } from '../../services/langgraph/workflowEngine.js';
import { estimateTokens, calculateCost } from '../../services/ai/aiService.js';
import { logger } from '../../middlewares/logger.js';
import { config } from '../../config/index.js';
import type { IWorkflow, IWorkflowExecution, IWorkflowGraph, IPaginatedResponse } from '../../types/models.js';

async function recordWorkflowCost(params: {
  organizationId: string;
  userId: string;
  resourceId: string;
  model: string;
  totalTokens: number;
}): Promise<void> {
  try {
    if (params.totalTokens <= 0) return;
    const cost = calculateCost(params.model, params.totalTokens, 0);
    if (cost === 0) return;
    await execute(
      `INSERT INTO llm_cost_logs
         (id, organization_id, user_id, resource_type, resource_id, model, prompt_tokens, completion_tokens, total_tokens, cost)
       VALUES (?, ?, ?, 'workflow', ?, ?, ?, ?, ?, ?)`,
      [uuidv4(), params.organizationId, params.userId, params.resourceId, params.model, params.totalTokens, 0, params.totalTokens, cost],
    );
    // 更新配额
    await execute(
      `UPDATE user_quota SET daily_used = daily_used + ?, monthly_used = monthly_used + ?, updated_at = NOW() WHERE user_id = ?`,
      [params.totalTokens, params.totalTokens, params.userId],
    );
  } catch (err) {
    logger.error(`recordWorkflowCost failed: ${err instanceof Error ? err.message : err}`);
  }
}

interface WorkflowCreate {
  name: string;
  description?: string;
  graph: IWorkflowGraph;
  max_tokens?: number;
  max_steps?: number;
}

export async function createWorkflow(organizationId: string, input: WorkflowCreate): Promise<IWorkflow> {
  const id = uuidv4();
  await execute(
    `INSERT INTO workflows (id, organization_id, name, description, graph, max_tokens, max_steps)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [id, organizationId, input.name, input.description ?? null, JSON.stringify(input.graph), input.max_tokens ?? 8000, input.max_steps ?? 20],
  );
  const result = await query<IWorkflow>('SELECT * FROM workflows WHERE id = ?', [id]);
  return result.rows[0]!;
}

export async function getWorkflows(organizationId: string, page: number, pageSize: number): Promise<IPaginatedResponse<IWorkflow>> {
  const offset = (page - 1) * pageSize;
  const [dataRes, countRes] = await Promise.all([
    query<IWorkflow>('SELECT * FROM workflows WHERE organization_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?', [organizationId, pageSize, offset]),
    query<{ count: string }>('SELECT COUNT(*) as count FROM workflows WHERE organization_id = ?', [organizationId]),
  ]);
  const total = parseInt(countRes.rows[0]?.count ?? '0', 10);
  return { data: dataRes.rows, pagination: { page, page_size: pageSize, total, total_pages: Math.ceil(total / pageSize) } };
}

export async function getWorkflow(id: string, organizationId: string): Promise<IWorkflow> {
  const result = await query<IWorkflow>('SELECT * FROM workflows WHERE id = ? AND organization_id = ?', [id, organizationId]);
  if (!result.rows[0]) throw new AppError(404, 'WORKFLOW_NOT_FOUND', '工作流不存在');
  return result.rows[0];
}

export async function updateWorkflow(id: string, organizationId: string, updates: Partial<WorkflowCreate & { status: string }>): Promise<IWorkflow> {
  await getWorkflow(id, organizationId);
  const fields: string[] = [];
  const values: unknown[] = [];
  for (const [key, value] of Object.entries(updates)) {
    if (value !== undefined) {
      fields.push(`${key} = ?`);
      values.push(key === 'graph' ? JSON.stringify(value) : value);
    }
  }
  if (fields.length === 0) return getWorkflow(id, organizationId);
  fields.push('updated_at = NOW()');
  values.push(id);
  await execute(`UPDATE workflows SET ${fields.join(', ')} WHERE id = ?`, values);
  return getWorkflow(id, organizationId);
}

export async function deleteWorkflow(id: string, organizationId: string): Promise<void> {
  await getWorkflow(id, organizationId);
  await execute('DELETE FROM workflow_executions WHERE workflow_id = ?', [id]);
  await execute('DELETE FROM workflows WHERE id = ?', [id]);
}

export async function runWorkflow(
  id: string,
  organizationId: string,
  userId: string,
  input: Record<string, unknown>,
): Promise<IWorkflowExecution> {
  const workflow = await getWorkflow(id, organizationId);

  const execution = await executeWorkflow(workflow, input);

  const execId = uuidv4();
  await execute(
    `INSERT INTO workflow_executions (id, workflow_id, status, input, output, node_results, total_tokens, total_cost, duration_ms, error_message, started_at, completed_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [execId, id, execution.status, JSON.stringify(execution.input), JSON.stringify(execution.output), JSON.stringify(execution.node_results), execution.total_tokens, execution.total_cost, execution.duration_ms, execution.error_message ?? null, execution.started_at, execution.completed_at],
  );

  if (execution.total_tokens > 0) {
    await recordWorkflowCost({
      organizationId,
      userId,
      resourceId: id,
      model: config.ai.model,
      totalTokens: execution.total_tokens,
    });
  }

  return { ...execution, id: execId };
}

export async function getExecutions(
  workflowId: string,
  organizationId: string,
  page: number,
  pageSize: number,
): Promise<IPaginatedResponse<IWorkflowExecution>> {
  await getWorkflow(workflowId, organizationId);
  const offset = (page - 1) * pageSize;
  const [dataRes, countRes] = await Promise.all([
    query<IWorkflowExecution>('SELECT * FROM workflow_executions WHERE workflow_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?', [workflowId, pageSize, offset]),
    query<{ count: string }>('SELECT COUNT(*) as count FROM workflow_executions WHERE workflow_id = ?', [workflowId]),
  ]);
  const total = parseInt(countRes.rows[0]?.count ?? '0', 10);
  return { data: dataRes.rows, pagination: { page, page_size: pageSize, total, total_pages: Math.ceil(total / pageSize) } };
}
