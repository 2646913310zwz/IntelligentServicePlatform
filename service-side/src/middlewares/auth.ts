import type { Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config/index.js';
import { query } from '../database/connection.js';
import { unauthorized, forbidden } from '../utils/response.js';
import type { AuthRequest } from '../types/express.js';
import type { IUser } from '../types/models.js';

interface JwtPayload {
  userId: string;
  organizationId: string;
  role: string;
}

export async function authenticate(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      unauthorized(res, '缺少认证令牌');
      return;
    }

    const token = authHeader.slice(7);
    const decoded = jwt.verify(token, config.jwt.secret) as JwtPayload;

    const result = await query<IUser>(
      'SELECT * FROM users WHERE id = ? AND status = ?',
      [decoded.userId, 'active'],
    );

    const user = result.rows[0];
    if (!user) {
      unauthorized(res, '用户不存在或已被禁用');
      return;
    }
    req.user = user;
    next();
  } catch {
    unauthorized(res, '无效的认证令牌');
  }
}

export function authorize(...roles: string[]) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      unauthorized(res, '请先登录');
      return;
    }
    if (roles.length > 0 && !roles.includes(req.user.role)) {
      forbidden(res, '权限不足');
      return;
    }
    next();
  };
}
