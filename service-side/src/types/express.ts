import type { Request } from 'express';
import type { IUser } from './models.js';

export interface AuthRequest extends Request {
  user?: IUser;
}

declare global {
  namespace Express {
    interface Request {
      user?: IUser;
    }
  }
}
