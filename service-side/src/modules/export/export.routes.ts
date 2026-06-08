/**
 * 导出路由 - 支持对话导出为 PDF/Markdown/Excel/Word/JSON/TXT
 */

import { Router } from 'express';
import type { Request, Response } from 'express';
import { authenticate } from '../../middlewares/auth.js';
import { query } from '../../database/connection.js';
import { exportChat, type ExportFormat, type ExportMessage } from '../../services/export/export.service.js';
import { AppError } from '../../middlewares/errorHandler.js';
import { logger } from '../../middlewares/logger.js';
import type { IUser } from '../../types/models.js';

const router = Router();

const VALID_FORMATS: ExportFormat[] = ['pdf', 'markdown', 'excel', 'word', 'json', 'txt'];

/** 消息行纪录类型 */
interface MessageRow {
  id: string;
  role: string;
  content: string;
  created_at: string;
}

/** 会话行纪录类型 */
interface SessionRow {
  id: string;
  title: string;
}

/** 校验导出格式 */
function validateFormat(format: unknown): ExportFormat {
  if (typeof format !== 'string' || !VALID_FORMATS.includes(format as ExportFormat)) {
    throw new AppError(400, `不支持的导出格式: ${format}，支持: ${VALID_FORMATS.join(', ')}`);
  }
  return format as ExportFormat;
}

/** 从扩展后的 req 对象中安全获取用户信息 */
function getUser(req: Request): IUser {
  const user = req.user;
  if (!user) {
    throw new AppError(401, '未认证');
  }
  return user;
}

/**
 * POST /api/export/chat/:sessionId
 * 导出单个对话的所有消息
 */
router.post('/chat/:sessionId', authenticate, async (req: Request, res: Response) => {
  const sessionId = req.params.sessionId;
  const formatParam = String(req.query.format ?? req.body?.format ?? 'markdown');
  const format = validateFormat(formatParam);
  const user = getUser(req);

  logger.info(`导出对话: sessionId=${sessionId}, format=${format}`);

  // 1. 获取会话信息
  const { rows: sessions } = await query<SessionRow>(
    'SELECT id, title FROM chat_sessions WHERE id = ? AND organization_id = ?',
    [sessionId, user.organization_id],
  );
  if (!sessions || sessions.length === 0) {
    throw new AppError(404, '对话不存在');
  }
  const session = sessions[0];

  // 2. 获取消息
  const { rows: messages } = await query<MessageRow>(
    'SELECT role, content, created_at FROM messages WHERE session_id = ? ORDER BY created_at ASC',
    [sessionId],
  );

  // 3. 导出
  const exportMessages: ExportMessage[] = messages.map((m) => ({
    role: m.role as ExportMessage['role'],
    content: m.content,
    timestamp: m.created_at,
  }));

  const result = await exportChat({
    title: session.title,
    messages: exportMessages,
    format,
  });

  // 4. 返回文件
  res.setHeader('Content-Type', result.contentType);
  res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(result.filename)}"`);
  res.setHeader('Content-Length', result.buffer.length);
  res.send(result.buffer);
});

/**
 * POST /api/export/chat/:sessionId/messages
 * 导出选中消息（自由选择）
 */
router.post('/chat/:sessionId/messages', authenticate, async (req: Request, res: Response) => {
  const sessionId = req.params.sessionId;
  const formatParam = String(req.query.format ?? req.body?.format ?? 'markdown');
  const format = validateFormat(formatParam);
  const user = getUser(req);
  const messageIds: string[] = Array.isArray(req.body?.message_ids) ? req.body.message_ids : [];

  logger.info(`导出选中消息: sessionId=${sessionId}, format=${format}, count=${messageIds.length}`);

  // 1. 获取会话信息
  const { rows: sessions } = await query<SessionRow>(
    'SELECT id, title FROM chat_sessions WHERE id = ? AND organization_id = ?',
    [sessionId, user.organization_id],
  );
  if (!sessions || sessions.length === 0) {
    throw new AppError(404, '对话不存在');
  }

  // 2. 获取指定消息
  let messages: MessageRow[];
  if (messageIds.length > 0) {
    const placeholders = messageIds.map(() => '?').join(',');
    const result = await query<MessageRow>(
      `SELECT role, content, created_at FROM messages WHERE session_id = ? AND id IN (${placeholders}) ORDER BY created_at ASC`,
      [sessionId, ...messageIds],
    );
    messages = result.rows;
  } else {
    const { rows } = await query<MessageRow>(
      'SELECT role, content, created_at FROM messages WHERE session_id = ? ORDER BY created_at ASC',
      [sessionId],
    );
    messages = rows;
  }

  const exportMessages: ExportMessage[] = messages.map((m) => ({
    role: m.role as ExportMessage['role'],
    content: m.content,
    timestamp: m.created_at,
  }));

  const result = await exportChat({
    title: sessions[0].title,
    messages: exportMessages,
    format,
  });

  res.setHeader('Content-Type', result.contentType);
  res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(result.filename)}"`);
  res.setHeader('Content-Length', result.buffer.length);
  res.send(result.buffer);
});

export default router;
