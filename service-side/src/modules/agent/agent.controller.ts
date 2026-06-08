import type { Response, NextFunction } from 'express';
import * as agentService from './agent.service.js';
import { AppError } from '../../middlewares/errorHandler.js';
import { success, created } from '../../utils/response.js';
import { parsePagination } from '../../utils/pagination.js';
import { checkContentSafety } from '../../services/safety/safetyService.js';
import type { AuthRequest } from '../../types/express.js';

function getId(req: AuthRequest): string {
  return req.params.id as string;
}

export async function createAgent(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', '未授权');
    created(res, await agentService.createAgent(req.user.organization_id, req.body), '智能体创建成功');
  } catch (error) { next(error); }
}

export async function getAgents(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', '未授权');
    const { page, pageSize } = parsePagination(req.query);
    success(res, await agentService.getAgents(req.user.organization_id, page, pageSize));
  } catch (error) { next(error); }
}

export async function getAgent(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', '未授权');
    success(res, await agentService.getAgent(getId(req), req.user.organization_id));
  } catch (error) { next(error); }
}

export async function updateAgent(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', '未授权');
    success(res, await agentService.updateAgent(getId(req), req.user.organization_id, req.body), '更新成功');
  } catch (error) { next(error); }
}

export async function deleteAgent(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', '未授权');
    await agentService.deleteAgent(getId(req), req.user.organization_id);
    success(res, null, '删除成功');
  } catch (error) { next(error); }
}

export async function executeAgent(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', '未授权');
    const agentId = getId(req);
    const { query, stream } = req.body as { query: string; stream?: boolean };

    // 安全检查
    const safetyResult = await checkContentSafety(req.user.organization_id, query);
    if (!safetyResult.safe) {
      const blockViolations = safetyResult.violations.filter((v) => v.action === 'block');
      if (blockViolations.length > 0) {
        throw new AppError(400, 'CONTENT_BLOCKED', `消息包含违规内容已被拦截: ${blockViolations.map((v) => v.rule_type).join(', ')}`);
      }
    }

    if (stream) {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      });
      res.flushHeaders();

      // 立即发送连接成功事件，让前端知道流已建立
      res.write(`data: ${JSON.stringify({ type: 'connected' })}\n\n`);

      try {
        for await (const event of agentService.runAgentStream(agentId, req.user.organization_id, req.user.id, query)) {
          res.write(`data: ${JSON.stringify(event)}\n\n`);
        }
      } catch (err) {
        res.write(`data: ${JSON.stringify({ type: 'error', error: err instanceof Error ? err.message : '执行失败' })}\n\n`);
      }
      res.write('data: [DONE]\n\n');
      res.end();
    } else {
      success(res, await agentService.runAgent(agentId, req.user.organization_id, req.user.id, query));
    }
  } catch (error) { next(error); }
}
