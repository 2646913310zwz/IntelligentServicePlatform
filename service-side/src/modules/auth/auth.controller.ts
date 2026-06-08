import type { Response, NextFunction } from 'express';
import * as authService from './auth.service.js';
import { AppError } from '../../middlewares/errorHandler.js';
import { success, created, fail } from '../../utils/response.js';
import type { AuthRequest } from '../../types/express.js';

export async function register(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await authService.register(req.body);
    created(res, result, '注册成功');
  } catch (error) {
    next(error);
  }
}

export async function login(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const { email, password } = req.body as { email: string; password: string };
    const result = await authService.login(email, password);
    success(res, result, '登录成功');
  } catch (error) {
    next(error);
  }
}

export async function getProfile(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', '未授权');
    const profile = await authService.getProfile(req.user.id);
    success(res, profile);
  } catch (error) {
    next(error);
  }
}

export async function updateProfile(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', '未授权');
    const profile = await authService.updateProfile(req.user.id, req.body);
    success(res, profile, '更新成功');
  } catch (error) {
    next(error);
  }
}

export async function changePassword(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', '未授权');
    const { current_password, new_password } = req.body as { current_password: string; new_password: string };
    await authService.changePassword(req.user.id, current_password, new_password);
    success(res, null, '密码修改成功');
  } catch (error) {
    next(error);
  }
}
