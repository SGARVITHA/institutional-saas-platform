import type { NextFunction, Request, Response } from 'express';
import type { AppRole } from './auth.js';
import { ApiError } from './errors.js';

export function requireRole(...allowedRoles: AppRole[]) {
  return function roleGuard(req: Request, _res: Response, next: NextFunction): void {
    if (!req.ctx) {
      next(new ApiError(401, 'UNAUTHORIZED', 'Authentication required.'));
      return;
    }

    if (!allowedRoles.includes(req.ctx.role)) {
      next(new ApiError(403, 'FORBIDDEN', 'You do not have permission for this action.'));
      return;
    }

    next();
  };
}
