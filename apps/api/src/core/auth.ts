import type { SupabaseClient } from '@supabase/supabase-js';
import type { NextFunction, Request, Response } from 'express';
import { ApiError } from './errors.js';
import { createAnonClient, createUserClient } from './supabase.js';

export type AppRole =
  | 'platform_admin'
  | 'institution_admin'
  | 'hod'
  | 'faculty'
  | 'student'
  | 'placement_officer';

export interface RequestContext {
  userId: string;
  tenantId: string;
  role: AppRole;
  userClient: SupabaseClient;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      requestId?: string;
      ctx?: RequestContext;
    }
  }
}

function decodeJwtPayload(token: string): Record<string, unknown> {
  const parts = token.split('.');
  if (parts.length !== 3) return {};
  try {
    const payload = Buffer.from(parts[1], 'base64url').toString('utf8');
    return JSON.parse(payload) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export function createAuthMiddleware(supabaseUrl: string, anonKey: string) {
  const anonClient = createAnonClient(supabaseUrl, anonKey);

  return async function authMiddleware(
    req: Request,
    _res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        throw new ApiError(401, 'UNAUTHORIZED', 'Missing or invalid Authorization header.');
      }

      const token = authHeader.slice('Bearer '.length).trim();
      if (!token) {
        throw new ApiError(401, 'UNAUTHORIZED', 'Missing access token.');
      }

      const { data, error } = await anonClient.auth.getUser(token);
      if (error || !data.user) {
        throw new ApiError(401, 'UNAUTHORIZED', 'Invalid or expired access token.');
      }

      const claims = decodeJwtPayload(token);
      const tenantId =
        typeof claims.tenant_id === 'string'
          ? claims.tenant_id
          : typeof data.user.app_metadata?.tenant_id === 'string'
            ? data.user.app_metadata.tenant_id
            : '';
      const role =
        typeof claims.user_role === 'string'
          ? claims.user_role
          : typeof data.user.app_metadata?.user_role === 'string'
            ? data.user.app_metadata.user_role
            : '';

      const needsTenant = role !== 'platform_admin';

      if (!role || (needsTenant && !tenantId)) {
        throw new ApiError(
          403,
          'MISSING_CLAIMS',
          'Account is not associated with an institution role.'
        );
      }

      const userClient = createUserClient(supabaseUrl, anonKey, token);

      let effectiveRole = role as AppRole;

      if (role !== 'platform_admin') {
        const { data: membership, error: membershipError } = await userClient
          .from('memberships')
          .select('status, role')
          .eq('user_id', data.user.id)
          .eq('tenant_id', tenantId)
          .is('deleted_at', null)
          .maybeSingle();

        if (membershipError) {
          throw membershipError;
        }
        if (!membership || membership.status !== 'active') {
          throw new ApiError(
            403,
            'MEMBERSHIP_INACTIVE',
            'Your institution membership is inactive or suspended.'
          );
        }
        effectiveRole = membership.role as AppRole;
      }

      req.ctx = {
        userId: data.user.id,
        tenantId,
        role: effectiveRole,
        userClient,
      };

      next();
    } catch (err) {
      next(err);
    }
  };
}
