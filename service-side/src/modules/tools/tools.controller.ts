import type { Response, NextFunction } from 'express';
import * as toolsService from './tools.service.js';
import { AppError } from '../../middlewares/errorHandler.js';
import { success, created } from '../../utils/response.js';
import { parsePagination } from '../../utils/pagination.js';
import type { AuthRequest } from '../../types/express.js';

function getId(req: AuthRequest): string {
  return req.params.id as string;
}

export async function createTool(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', '未授权');
    const tool = await toolsService.createTool(req.user.organization_id, req.body);
    created(res, tool, '工具创建成功');
  } catch (error) { next(error); }
}

export async function getTools(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', '未授权');
    const { page, pageSize } = parsePagination(req.query);
    success(res, await toolsService.getTools(req.user.organization_id, page, pageSize));
  } catch (error) { next(error); }
}

export async function getTool(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', '未授权');
    success(res, await toolsService.getTool(getId(req), req.user.organization_id));
  } catch (error) { next(error); }
}

export async function updateTool(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', '未授权');
    success(res, await toolsService.updateTool(getId(req), req.user.organization_id, req.body), '更新成功');
  } catch (error) { next(error); }
}

export async function deleteTool(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', '未授权');
    await toolsService.deleteTool(getId(req), req.user.organization_id);
    success(res, null, '删除成功');
  } catch (error) { next(error); }
}

export async function executeTool(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', '未授权');
    const { params } = req.body as { params?: Record<string, unknown> };
    success(res, await toolsService.executeTool(getId(req), req.user.organization_id, params ?? {}), '执行成功');
  } catch (error) { next(error); }
}
