import type { Response, NextFunction } from 'express';
import * as knowledgeService from './knowledge.service.js';
import { AppError } from '../../middlewares/errorHandler.js';
import { success, created, fail } from '../../utils/response.js';
import { parsePagination } from '../../utils/pagination.js';
import type { AuthRequest } from '../../types/express.js';

export async function createKnowledgeBase(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', '未授权');
    const kb = await knowledgeService.createKnowledgeBase(req.user.organization_id, req.body);
    created(res, kb, '知识库创建成功');
  } catch (error) { next(error); }
}

export async function getKnowledgeBases(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', '未授权');
    const { page, pageSize } = parsePagination(req.query);
    const result = await knowledgeService.getKnowledgeBases(req.user.organization_id, page, pageSize);
    success(res, result);
  } catch (error) { next(error); }
}

export async function getKnowledgeBase(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', '未授权');
    const kbId = req.params.id as string;
    const kb = await knowledgeService.getKnowledgeBase(kbId, req.user.organization_id);
    success(res, kb);
  } catch (error) { next(error); }
}

export async function updateKnowledgeBase(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', '未授权');
    const kbId = req.params.id as string;
    const kb = await knowledgeService.updateKnowledgeBase(kbId, req.user.organization_id, req.body);
    success(res, kb, '更新成功');
  } catch (error) { next(error); }
}

export async function deleteKnowledgeBase(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', '未授权');
    await knowledgeService.deleteKnowledgeBase(req.params.id as string, req.user.organization_id);
    success(res, null, '删除成功');
  } catch (error) { next(error); }
}

export async function uploadDocument(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', '未授权');
    if (!req.file) throw new AppError(400, 'NO_FILE', '请上传文件');
    const kbId = req.params.id as string;
    const doc = await knowledgeService.addDocument(kbId, req.user.organization_id, req.file);
    created(res, doc, '文档上传成功，正在处理中');
  } catch (error) { next(error); }
}

export async function askQuestion(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', '未授权');
    const { question, top_k, stream } = req.body as { question: string; top_k?: number; stream?: boolean };

    if (stream) {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      });

      try {
        const kbId = req.params.id as string;
      const generator = knowledgeService.askKnowledgeBaseStream(
        kbId, req.user.organization_id, question, top_k,
      );
        for await (const event of generator) {
          res.write(`data: ${JSON.stringify(event)}\n\n`);
        }
      } catch (err) {
        res.write(`data: ${JSON.stringify({ type: 'error', error: err instanceof Error ? err.message : '查询失败' })}\n\n`);
      }

      res.write('data: [DONE]\n\n');
      res.end();
    } else {
      const kbId = req.params.id as string;
      const result = await knowledgeService.askKnowledgeBase(
        kbId, req.user.organization_id, question, top_k,
      );
      success(res, result);
    }
  } catch (error) { next(error); }
}
