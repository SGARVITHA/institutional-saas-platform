import type { NextFunction, Request, Response } from 'express';
import { ApiError } from '../../core/errors.js';
import { getAdminClient } from './adminClient.js';

export async function requirePlatformAdmin(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.ctx || req.ctx.role !== 'platform_admin') {
      throw new ApiError(403, 'FORBIDDEN', 'Platform admin role required.');
    }

    const admin = getAdminClient();
    const { data, error } = await admin
      .from('platform_admins')
      .select('user_id')
      .eq('user_id', req.ctx.userId)
      .maybeSingle();

    if (error) {
      throw error;
    }

    if (!data) {
      throw new ApiError(403, 'FORBIDDEN', 'Platform admin record not found.');
    }

    next();
  } catch (err) {
    next(err);
  }
}
