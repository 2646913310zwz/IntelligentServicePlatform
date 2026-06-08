import type { Request, Response, NextFunction } from 'express';
import { ZodError, type ZodSchema } from 'zod';
import { fail } from '../utils/response.js';

export function validate(schema: ZodSchema, source: 'body' | 'query' | 'params' = 'body') {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const data = schema.parse(req[source]);
      req[source] = data;
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const detail = error.errors
          .map((e) => `${e.path.join('.')}: ${e.message}`)
          .join('; ');
        fail(res, 'VALIDATION_ERROR', detail, 422);
        return;
      }
      fail(res, 'VALIDATION_ERROR', '请求参数验证失败', 422);
    }
  };
}
