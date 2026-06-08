import type { Request, Response, NextFunction } from 'express';
import { config } from '../config/index.js';
import { fail } from '../utils/response.js';

export class AppError extends Error {
  constructor(
    public statusCode: number,
    public code: string,
    message: string,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export function errorHandler(err: Error, _req: Request, res: Response, _next: NextFunction): void {
  if (config.env === 'development') {
    console.error('[Error]', err);
  }

  if (err instanceof AppError) {
    fail(res, err.code, err.message, err.statusCode);
    return;
  }

  if (err.name === 'UnauthorizedError') {
    fail(res, 'UNAUTHORIZED', '认证失败', 401);
    return;
  }

  fail(res, 'INTERNAL_ERROR', config.env === 'development' ? err.message : '服务器内部错误', 500);
}
