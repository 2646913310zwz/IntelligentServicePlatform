import { v4 as uuidv4 } from 'uuid';
import { query, execute } from '../../database/connection.js';
import { AppError } from '../../middlewares/errorHandler.js';
import { executeAgent, executeAgentStream } from '../../services/langgraph/agentEngine.js';
import { estimateTokens, calculateCost } from '../../services/ai/aiService.js';
import { semanticSearch } from '../../services/ai/embeddingService.js';
import { logger } from '../../middlewares/logger.js';
import type { IAgent, ITool, IPaginatedResponse, IUserMemory } from '../../types/models.js';

/**
 * 构建增强上下文：从知识库和记忆中检索相关内容，拼接到用户查询之前
 */
async function buildAugmentedQuery(
  agent: IAgent,
  userId: string,
  queryText: string,
): Promise<string> {
  const contextParts: string[] = [];

  // 1. 知识库检索
  const kbIds = (agent.knowledge_bases as unknown as string[]) ?? [];
  if (kbIds.length > 0) {
    const kbResults: string[] = [];
    for (const kbId of kbIds) {
      try {
        const results = await semanticSearch(queryText, kbId, 3);
        kbResults.push(...results.map((r) => r.chunk.content));
      } catch (err) {
        logger.error(`[Agent KB Search] kb ${kbId} 检索失败:`, err);
      }
    }
    if (kbResults.length > 0) {
      contextParts.push('【知识库参考内容】\n' + kbResults.join('\n---\n'));
    }
  }

  // 2. 记忆检索
  if (agent.memory_enabled) {
    try {
      const memories = await query<IUserMemory>(
        `SELECT * FROM user_memory WHERE user_id = ? ORDER BY importance DESC, created_at DESC LIMIT 10`,
        [userId],
      );
      if (memories.rows.length > 0) {
        // 简单关键词匹配
        const relevant = memories.rows.filter((m) =>
          queryText.split(/\s+/).some((word) => word.length > 1 && m.content.includes(word)),
        ).slice(0, 5);
        if (relevant.length > 0) {
          contextParts.push('【用户记忆】\n' + relevant.map((m) => `- ${m.content}`).join('\n'));
        }
      }
    } catch (err) {
      logger.error('[Agent Memory] 记忆检索失败:', err);
    }
  }

  if (contextParts.length === 0) return queryText;
  return contextParts.join('\n\n') + '\n\n【用户问题】\n' + queryText;
}

async function recordAgentCost(params: {
  organizationId: string;
  userId: string;
  resourceId: string;
  model: string;
  promptText: string;
  completionText: string;
}): Promise<void> {
  try {
    const promptTokens = estimateTokens(params.promptText);
    const completionTokens = estimateTokens(params.completionText);
    const cost = calculateCost(params.model, promptTokens, completionTokens);
    if (promptTokens + completionTokens === 0 && cost === 0) return;
    await execute(
      `INSERT INTO llm_cost_logs
         (id, organization_id, user_id, resource_type, resource_id, model, prompt_tokens, completion_tokens, total_tokens, cost)
       VALUES (?, ?, ?, 'agent', ?, ?, ?, ?, ?, ?)`,
      [uuidv4(), params.organizationId, params.userId, params.resourceId, params.model, promptTokens, completionTokens, promptTokens + completionTokens, cost],
    );
    // 更新配额
    const totalTokens = promptTokens + completionTokens;
    await execute(
      `UPDATE user_quota SET daily_used = daily_used + ?, monthly_used = monthly_used + ?, updated_at = NOW() WHERE user_id = ?`,
      [totalTokens, totalTokens, params.userId],
    );
  } catch (err) {
    logger.error(`recordAgentCost failed: ${err instanceof Error ? err.message : err}`);
  }
}

interface AgentCreate {
  name: string;
  description?: string;
  system_prompt: string;
  model?: string;
  temperature?: number;
  max_tokens?: number;
  max_iterations?: number;
  tools?: string[];
  knowledge_bases?: string[];
  memory_enabled?: boolean;
  safety_enabled?: boolean;
}

export async function createAgent(organizationId: string, input: AgentCreate): Promise<IAgent> {
  const id = uuidv4();
  await execute(
    `INSERT INTO agents (id, organization_id, name, description, system_prompt, model, temperature, max_tokens, max_iterations, tools, knowledge_bases, memory_enabled, safety_enabled, config)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, organizationId, input.name, input.description ?? null, input.system_prompt, input.model ?? 'gpt-4o', input.temperature ?? 0.7, input.max_tokens ?? 4000, input.max_iterations ?? 5, JSON.stringify(input.tools ?? []), JSON.stringify(input.knowledge_bases ?? []), input.memory_enabled ?? false, input.safety_enabled ?? false, JSON.stringify({})],
  );
  const result = await query<IAgent>('SELECT * FROM agents WHERE id = ?', [id]);
  return result.rows[0]!;
}

export async function getAgents(organizationId: string, page: number, pageSize: number): Promise<IPaginatedResponse<IAgent>> {
  const offset = (page - 1) * pageSize;
  const [dataRes, countRes] = await Promise.all([
    query<IAgent>('SELECT * FROM agents WHERE organization_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?', [organizationId, pageSize, offset]),
    query<{ count: string }>('SELECT COUNT(*) as count FROM agents WHERE organization_id = ?', [organizationId]),
  ]);
  const total = parseInt(countRes.rows[0]?.count ?? '0', 10);
  return { data: dataRes.rows, pagination: { page, page_size: pageSize, total, total_pages: Math.ceil(total / pageSize) } };
}

export async function getAgent(id: string, organizationId: string): Promise<IAgent> {
  const result = await query<IAgent>('SELECT * FROM agents WHERE id = ? AND organization_id = ?', [id, organizationId]);
  if (!result.rows[0]) throw new AppError(404, 'AGENT_NOT_FOUND', '智能体不存在');
  return result.rows[0];
}

export async function updateAgent(id: string, organizationId: string, updates: Partial<AgentCreate & { status: string }>): Promise<IAgent> {
  await getAgent(id, organizationId);
  const fields: string[] = [];
  const values: unknown[] = [];
  for (const [key, value] of Object.entries(updates)) {
    if (value !== undefined) {
      fields.push(`${key} = ?`);
      values.push(Array.isArray(value) ? JSON.stringify(value) : value);
    }
  }
  if (fields.length === 0) return getAgent(id, organizationId);
  fields.push('updated_at = NOW()');
  values.push(id);
  await execute(`UPDATE agents SET ${fields.join(', ')} WHERE id = ?`, values);
  return getAgent(id, organizationId);
}

export async function deleteAgent(id: string, organizationId: string): Promise<void> {
  await getAgent(id, organizationId);
  await execute('DELETE FROM agents WHERE id = ?', [id]);
}

export async function runAgent(id: string, organizationId: string, userId: string, queryText: string): Promise<{
  finalAnswer: string | null;
  steps: number;
  messages: unknown[];
}> {
  const agent = await getAgent(id, organizationId);
  if (agent.status !== 'active') throw new AppError(400, 'AGENT_NOT_ACTIVE', '智能体未激活');

  const toolsResult = await query<ITool>('SELECT * FROM tools WHERE organization_id = ? AND enabled = true', [organizationId]);
  const agentTools = toolsResult.rows.filter((t) => (agent.tools as unknown as string[])?.includes(t.id));

  // 增强查询：注入知识库和记忆上下文
  const augmentedQuery = await buildAugmentedQuery(agent, userId, queryText);
  const result = await executeAgent(agent, agentTools, augmentedQuery);

  await recordAgentCost({
    organizationId,
    userId,
    resourceId: id,
    model: agent.model,
    promptText: queryText,
    completionText: result.finalAnswer ?? '',
  });

  return {
    finalAnswer: result.finalAnswer,
    steps: result.steps,
    messages: result.messages,
  };
}

export async function* runAgentStream(
  id: string,
  organizationId: string,
  userId: string,
  queryText: string,
): AsyncGenerator<{ type: string; content: unknown }, void, unknown> {
  const agent = await getAgent(id, organizationId);
  if (agent.status !== 'active') throw new AppError(400, 'AGENT_NOT_ACTIVE', '智能体未激活');

  yield { type: 'agent', content: { name: agent.name } };
  yield { type: 'thinking', content: '正在分析问题...' };

  const toolsResult = await query<ITool>('SELECT * FROM tools WHERE organization_id = ? AND enabled = true', [organizationId]);
  const agentTools = toolsResult.rows.filter((t) => (agent.tools as unknown as string[])?.includes(t.id));

  yield { type: 'thinking', content: agentTools.length > 0 ? `加载了 ${agentTools.length} 个工具` : '无可用工具，直接推理' };

  // 增强查询
  const augmentedQuery = await buildAugmentedQuery(agent, userId, queryText);
  if (augmentedQuery !== queryText) {
    yield { type: 'thinking', content: '已加载知识库和记忆上下文' };
  }

  // 使用流式引擎，每个步骤实时 yield 到前端
  const stream = executeAgentStream(agent, agentTools, augmentedQuery);
  let finalAnswer = '';
  let steps = 0;

  let next = await stream.next();
  while (!next.done) {
    yield next.value;
    if (next.value.type === 'answer') {
      finalAnswer = next.value.content as string;
    }
    steps++;
    next = await stream.next();
  }
  // next.value 是 return 的结果
  const result = (next.value as { finalAnswer?: string; steps?: number }) ?? {};
  if (result.finalAnswer) finalAnswer = result.finalAnswer;
  if (result.steps) steps = result.steps;

  // 记录成本
  await recordAgentCost({
    organizationId,
    userId,
    resourceId: id,
    model: agent.model,
    promptText: queryText,
    completionText: finalAnswer,
  });

  yield { type: 'step', content: { name: '推理完成', detail: `共 ${steps} 步` } };
}
