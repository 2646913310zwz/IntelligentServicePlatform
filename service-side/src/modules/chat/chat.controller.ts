import type { Response, NextFunction } from 'express';
import * as chatService from './chat.service.js';
import { AppError } from '../../middlewares/errorHandler.js';
import { parsePagination } from '../../utils/pagination.js';
import { success, created, paginated, fail } from '../../utils/response.js';
import { checkContentSafety } from '../../services/safety/safetyService.js';
import type { AuthRequest } from '../../types/express.js';
import { logger } from '../../middlewares/logger.js';

export async function createSession(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', '未授权');
    const session = await chatService.createSession(req.user.id, req.user.organization_id, req.body);
    created(res, session, '对话创建成功');
  } catch (error) { next(error); }
}

export async function getSessions(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', '未授权');
    const { page, pageSize } = parsePagination(req.query);
    const result = await chatService.getSessions(req.user.id, page, pageSize);
    success(res, result);
  } catch (error) { next(error); }
}

export async function getSession(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', '未授权');
    const sessionId = req.params.id as string;
    const session = await chatService.getSession(sessionId, req.user.id);
    success(res, session);
  } catch (error) { next(error); }
}

export async function updateSession(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', '未授权');
    const sessionId = req.params.id as string;
    const { title } = req.body as { title?: string };
    if (!title) throw new AppError(400, 'VALIDATION_ERROR', '标题不能为空');
    const session = await chatService.updateSession(sessionId, req.user.id, title);
    success(res, session, '更新成功');
  } catch (error) { next(error); }
}

export async function getMessages(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', '未授权');
    const sessionId = req.params.id as string;
    await chatService.getSession(sessionId, req.user.id);
    const { page, pageSize } = parsePagination(req.query, 50);
    const result = await chatService.getMessages(sessionId, page, pageSize);
    success(res, result);
  } catch (error) { next(error); }
}

export async function sendMessage(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', '未授权');
    const sessionId = req.params.id as string;
    const session = await chatService.getSession(sessionId, req.user.id);
    const { content, stream } = req.body as { content: string; stream?: boolean };

    // 安全检查：检测 prompt 注入、PII 等违规内容
    const safetyResult = await checkContentSafety(req.user.organization_id, content);
    if (!safetyResult.safe) {
      const blockViolations = safetyResult.violations.filter((v) => v.action === 'block');
      if (blockViolations.length > 0) {
        throw new AppError(400, 'CONTENT_BLOCKED', `消息包含违规内容已被拦截: ${blockViolations.map((v) => v.rule_type).join(', ')}`);
      }
    }

    const userMsg = await chatService.sendMessage(session.id, req.user.id, content);

    if (stream) {
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders();

      res.write(`data: ${JSON.stringify({ type: 'user_message', message: userMsg })}\n\n`);

      try {
        const generator = chatService.generateStreamResponse(session.id, content, req.user.id, req.user.organization_id);
        for await (const event of generator) {
          if (event.type === 'done') {
            res.write('data: [DONE]\n\n');
          } else {
            res.write(`data: ${JSON.stringify(event)}\n\n`);
          }
        }
      } catch (err) {
        console.error('=== Stream Generation Error ===');
        console.error('Error type:', typeof err);
        console.error('Error constructor:', err?.constructor?.name);
        if (err instanceof Error) {
          console.error('Error name:', err.name);
          console.error('Error message:', err.message);
          console.error('Error stack:', err.stack);
        } else {
          console.error('Raw error:', JSON.stringify(err, null, 2));
        }
        console.error('=============================');
        const errorMsg = err instanceof Error ? err.message : '生成回复失败';
        logger.error(new Error(`Stream generation error: ${errorMsg}`));
        res.write(`data: ${JSON.stringify({ type: 'error', error: errorMsg })}\n\n`);
        res.write('data: [DONE]\n\n');
      }

      res.end();
    } else {
      const response = await chatService.generateResponse(session.id, content, req.user.id, req.user.organization_id);
      success(res, { user_message: userMsg, response }, '回复成功');
    }
  } catch (error) { next(error); }
}

export async function deleteSession(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', '未授权');
    await chatService.deleteSession(req.params.id as string, req.user.id);
    success(res, null, '删除成功');
  } catch (error) { next(error); }
}

export async function deleteMessages(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', '未授权');
    const sessionId = req.params.id as string;
    const messageId = req.params.messageId as string;
    const result = await chatService.deleteMessagesAfter(sessionId, req.user.id, messageId);
    success(res, result, '删除成功');
  } catch (error) { next(error); }
}
