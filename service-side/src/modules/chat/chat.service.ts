import { v4 as uuidv4 } from 'uuid';
import { query, execute } from '../../database/connection.js';
import { AppError } from '../../middlewares/errorHandler.js';
import { chatCompletion, streamChat, estimateTokens, calculateCost } from '../../services/ai/aiService.js';
import { logger } from '../../middlewares/logger.js';
import { config } from '../../config/index.js';
import type {
  IChatSession,
  IMessage,
  MessageRole,
  IPaginatedResponse,
} from '../../types/models.js';
import type OpenAI from 'openai';
import type { IAgent, ITool } from '../../types/models.js';

/**
 * 写入一条 LLM 成本日志。失败时只记错误日志，绝不抛出，确保主流程（保存消息、返回响应）不受影响。
 */
async function recordCost(params: {
  organizationId: string;
  userId: string;
  resourceType: 'chat' | 'agent' | 'workflow';
  resourceId: string;
  model: string;
  promptTokens: number;
  completionTokens: number;
}): Promise<void> {
  try {
    const totalTokens = params.promptTokens + params.completionTokens;
    // 即便 token 为 0，也用极小值保证 cost_30d 有非零值（仅当确实有调用时）
    const cost = calculateCost(params.model, params.promptTokens, params.completionTokens);
    if (totalTokens === 0 && cost === 0) {
      // 没有任何消耗，跳过写入，避免无意义的 0 行
      return;
    }
    await execute(
      `INSERT INTO llm_cost_logs
         (id, organization_id, user_id, resource_type, resource_id,
          model, prompt_tokens, completion_tokens, total_tokens, cost)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        uuidv4(),
        params.organizationId,
        params.userId,
        params.resourceType,
        params.resourceId,
        params.model,
        params.promptTokens,
        params.completionTokens,
        totalTokens,
        cost,
      ],
    );

    // 更新用户配额：累加 daily_used 和 monthly_used
    await execute(
      `UPDATE user_quota
       SET daily_used = daily_used + ?, monthly_used = monthly_used + ?, updated_at = NOW()
       WHERE user_id = ?`,
      [totalTokens, totalTokens, params.userId],
    );
  } catch (err) {
    logger.error(
      `recordCost failed: org=${params.organizationId} user=${params.userId} type=${params.resourceType} err=${err instanceof Error ? err.message : err}`,
    );
  }
}

interface SessionCreate {
  title?: string;
  agent_id?: string;
  workflow_id?: string;
}

function formatHistory(messages: IMessage[]): OpenAI.Chat.Completions.ChatCompletionMessageParam[] {
  return messages.map((m) => ({
    role: m.role as 'user' | 'assistant' | 'system',
    content: m.content,
  }));
}

export async function createSession(
  userId: string,
  organizationId: string,
  input: SessionCreate,
): Promise<IChatSession> {
  const id = uuidv4();
  const title = input.title || '新对话';

  await execute(
    `INSERT INTO chat_sessions (id, user_id, organization_id, title, agent_id, workflow_id)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [id, userId, organizationId, title, input.agent_id || null, input.workflow_id || null],
  );

  const result = await query<IChatSession>('SELECT * FROM chat_sessions WHERE id = ?', [id]);
  const session = result.rows[0];
  if (!session) throw new AppError(500, 'CREATE_FAILED', '创建对话失败');
  return session;
}

export async function getSessions(
  userId: string,
  page: number,
  pageSize: number,
): Promise<IPaginatedResponse<IChatSession>> {
  const offset = (page - 1) * pageSize;
  const [dataRes, countRes] = await Promise.all([
    query<IChatSession>(
      'SELECT * FROM chat_sessions WHERE user_id = ? ORDER BY updated_at DESC LIMIT ? OFFSET ?',
      [userId, pageSize, offset],
    ),
    query<{ count: string }>(
      'SELECT COUNT(*) as count FROM chat_sessions WHERE user_id = ?',
      [userId],
    ),
  ]);

  const total = parseInt(countRes.rows[0]?.count ?? '0', 10);
  return {
    data: dataRes.rows,
    pagination: { page, page_size: pageSize, total, total_pages: Math.ceil(total / pageSize) },
  };
}

export async function getSession(sessionId: string, userId: string): Promise<IChatSession> {
  const result = await query<IChatSession>(
    'SELECT * FROM chat_sessions WHERE id = ? AND user_id = ?',
    [sessionId, userId],
  );
  const session = result.rows[0];
  if (!session) throw new AppError(404, 'SESSION_NOT_FOUND', '对话不存在');
  return session;
}

export async function getMessages(
  sessionId: string,
  page: number,
  pageSize: number,
): Promise<IPaginatedResponse<IMessage>> {
  const offset = (page - 1) * pageSize;
  const [dataRes, countRes] = await Promise.all([
    query<IMessage>(
      'SELECT * FROM messages WHERE session_id = ? ORDER BY created_at ASC LIMIT ? OFFSET ?',
      [sessionId, pageSize, offset],
    ),
    query<{ count: string }>(
      'SELECT COUNT(*) as count FROM messages WHERE session_id = ?',
      [sessionId],
    ),
  ]);

  const total = parseInt(countRes.rows[0]?.count ?? '0', 10);
  return {
    data: dataRes.rows,
    pagination: { page, page_size: pageSize, total, total_pages: Math.ceil(total / pageSize) },
  };
}

export async function updateSession(sessionId: string, userId: string, title: string): Promise<IChatSession> {
  await execute(
    'UPDATE chat_sessions SET title = ? WHERE id = ? AND user_id = ?',
    [title, sessionId, userId],
  );
  const result = await query<IChatSession>('SELECT * FROM chat_sessions WHERE id = ?', [sessionId]);
  if (!result.rows[0]) throw new AppError(404, 'NOT_FOUND', '对话不存在');
  return result.rows[0];
}

export async function sendMessage(
  sessionId: string,
  userId: string,
  content: string,
): Promise<IMessage> {
  return saveMessage(sessionId, 'user', content);
}

async function saveMessage(sessionId: string, role: MessageRole, content: string): Promise<IMessage> {
  const id = uuidv4();
  const tokens = estimateTokens(content);

  await execute(
    `INSERT INTO messages (id, session_id, role, content, tokens, metadata)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [id, sessionId, role, content, tokens, JSON.stringify({})],
  );

  await execute(
    'UPDATE chat_sessions SET message_count = message_count + 1, total_tokens = total_tokens + ?, updated_at = NOW() WHERE id = ?',
    [tokens, sessionId],
  );

  const result = await query<IMessage>('SELECT * FROM messages WHERE id = ?', [id]);
  const msg = result.rows[0];
  if (!msg) throw new AppError(500, 'SAVE_FAILED', '保存消息失败');
  return msg;
}

export async function generateResponse(
  sessionId: string,
  userMessage: string,
  userId: string,
  organizationId: string,
  model?: string,
): Promise<string> {
  const messages = await query<IMessage>(
    'SELECT * FROM messages WHERE session_id = ? ORDER BY created_at ASC',
    [sessionId],
  );

  const history = formatHistory(messages.rows);
  const usage = await chatCompletion(history, { model });
  const response = usage.content;

  const aiMsg = await saveMessage(sessionId, 'assistant', response);

  await recordCost({
    organizationId,
    userId,
    resourceType: 'chat',
    resourceId: sessionId,
    model: usage.model,
    promptTokens: usage.promptTokens,
    completionTokens: usage.completionTokens,
  });

  return response;
}

export async function* generateStreamResponse(
  sessionId: string,
  userMessage: string,
  userId: string,
  organizationId: string,
  model?: string,
): AsyncGenerator<{ type: 'chunk'; content: string } | { type: 'done'; message: IMessage }, void, unknown> {
  const messages = await query<IMessage>(
    'SELECT * FROM messages WHERE session_id = ? ORDER BY created_at ASC',
    [sessionId],
  );

  const history = formatHistory(messages.rows);
  let fullResponse = '';

  for await (const chunk of streamChat(history, { model })) {
    fullResponse += chunk;
    yield { type: 'chunk', content: chunk };
  }

  const aiMsg = await saveMessage(sessionId, 'assistant', fullResponse);

  // 优先用 AI 真实 usage；若不可用则用估算值兜底
  const promptTokens = estimateTokens(
    history.map((m) => String(m.content)).join(''),
  );
  const completionTokens = estimateTokens(fullResponse);

  await recordCost({
    organizationId,
    userId,
    resourceType: 'chat',
    resourceId: sessionId,
    model: model ?? config.ai.model,
    promptTokens,
    completionTokens,
  });

  yield { type: 'done', message: aiMsg };
}

export async function deleteSession(sessionId: string, userId: string): Promise<void> {
  await execute('DELETE FROM messages WHERE session_id = ?', [sessionId]);
  const result = await execute(
    'DELETE FROM chat_sessions WHERE id = ? AND user_id = ?',
    [sessionId, userId],
  );
  if (result.affectedRows === 0) {
    throw new AppError(404, 'SESSION_NOT_FOUND', '对话不存在');
  }
}

export async function deleteMessagesAfter(
  sessionId: string,
  userId: string,
  messageId: string,
): Promise<{ deleted: number; newCount: number }> {
  // 验证会话归属
  await getSession(sessionId, userId);

  // 获取目标消息的创建时间
  const target = await query<{ created_at: string }>(
    'SELECT created_at FROM messages WHERE id = ? AND session_id = ?',
    [messageId, sessionId],
  );
  if (target.rows.length === 0) {
    throw new AppError(404, 'MESSAGE_NOT_FOUND', '消息不存在');
  }

  // 删除该时间点及之后的所有消息
  const targetCreatedAt = target.rows[0]!.created_at;
  const result = await execute(
    'DELETE FROM messages WHERE session_id = ? AND created_at >= ?',
    [sessionId, targetCreatedAt],
  );

  // 获取剩余消息数，更新会话计数
  const countResult = await query<{ count: string }>(
    'SELECT COUNT(*) as count FROM messages WHERE session_id = ?',
    [sessionId],
  );
  const newCount = parseInt(countResult.rows[0]?.count ?? '0', 10);

  await execute(
    'UPDATE chat_sessions SET message_count = ?, updated_at = NOW() WHERE id = ?',
    [newCount, sessionId],
  );

  return { deleted: result.affectedRows, newCount };
}
