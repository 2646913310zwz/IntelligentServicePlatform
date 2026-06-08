import type { Response, NextFunction } from 'express';
import * as workflowService from './workflow.service.js';
import { AppError } from '../../middlewares/errorHandler.js';
import { success, created } from '../../utils/response.js';
import { parsePagination } from '../../utils/pagination.js';
import type { AuthRequest } from '../../types/express.js';

function getId(req: AuthRequest): string {
  return req.params.id as string;
}

export async function createWorkflow(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', '未授权');
    created(res, await workflowService.createWorkflow(req.user.organization_id, req.body), '工作流创建成功');
  } catch (error) { next(error); }
}

export async function getWorkflows(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', '未授权');
    const { page, pageSize } = parsePagination(req.query);
    success(res, await workflowService.getWorkflows(req.user.organization_id, page, pageSize));
  } catch (error) { next(error); }
}

export async function getWorkflow(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', '未授权');
    success(res, await workflowService.getWorkflow(getId(req), req.user.organization_id));
  } catch (error) { next(error); }
}

export async function updateWorkflow(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', '未授权');
    success(res, await workflowService.updateWorkflow(getId(req), req.user.organization_id, req.body), '更新成功');
  } catch (error) { next(error); }
}

export async function deleteWorkflow(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', '未授权');
    await workflowService.deleteWorkflow(getId(req), req.user.organization_id);
    success(res, null, '删除成功');
  } catch (error) { next(error); }
}

export async function executeWorkflow(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', '未授权');
    const { input } = req.body as { input?: Record<string, unknown> };
    success(res, await workflowService.runWorkflow(getId(req), req.user.organization_id, req.user.id, input ?? {}), '执行成功');
  } catch (error) { next(error); }
}

export async function getExecutions(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', '未授权');
    const { page, pageSize } = parsePagination(req.query);
    success(res, await workflowService.getExecutions(getId(req), req.user.organization_id, page, pageSize));
  } catch (error) { next(error); }
}
