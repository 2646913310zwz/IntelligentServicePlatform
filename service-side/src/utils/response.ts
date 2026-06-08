import { type IApiResponse } from '../types/index.js';
import type { Response } from 'express';

export function success<T>(res: Response, data: T, message?: string, statusCode = 200): void {
  const body: IApiResponse<T> = { success: true, data, message };
  res.status(statusCode).json(body);
}

export function created<T>(res: Response, data: T, message = '创建成功'): void {
  success(res, data, message, 201);
}

export function fail(res: Response, code: string, detail: string, statusCode = 400): void {
  const body: IApiResponse = {
    success: false,
    error: { code, detail },
  };
  res.status(statusCode).json(body);
}

export function notFound(res: Response, detail = '资源不存在'): void {
  fail(res, 'NOT_FOUND', detail, 404);
}

export function unauthorized(res: Response, detail = '未授权访问'): void {
  fail(res, 'UNAUTHORIZED', detail, 401);
}

export function forbidden(res: Response, detail = '权限不足'): void {
  fail(res, 'FORBIDDEN', detail, 403);
}

export function serverError(res: Response, detail = '服务器内部错误'): void {
  fail(res, 'INTERNAL_ERROR', detail, 500);
}

export function paginated<T>(
  res: Response,
  data: T[],
  total: number,
  page: number,
  pageSize: number,
): void {
  const body: IApiResponse = {
    success: true,
    data: {
      data,
      pagination: {
        page,
        page_size: pageSize,
        total,
        total_pages: Math.ceil(total / pageSize),
      },
    },
  };
  res.status(200).json(body);
}
