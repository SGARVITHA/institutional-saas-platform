import type { NextFunction, Request, Response } from 'express';
import type { ZodTypeAny } from 'zod';
import { ApiError } from './errors.js';

export function validateBody<T extends ZodTypeAny>(schema: T) {
  return function bodyValidator(req: Request, _res: Response, next: NextFunction): void {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      next(
        new ApiError(400, 'VALIDATION_ERROR', 'Invalid request body.', {
          issues: parsed.error.issues,
        })
      );
      return;
    }
    req.body = parsed.data;
    next();
  };
}

export function validateQuery<T extends ZodTypeAny>(schema: T) {
  return function queryValidator(req: Request, _res: Response, next: NextFunction): void {
    const parsed = schema.safeParse(req.query);
    if (!parsed.success) {
      next(
        new ApiError(400, 'VALIDATION_ERROR', 'Invalid query parameters.', {
          issues: parsed.error.issues,
        })
      );
      return;
    }
    next();
  };
}
