import crypto from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { ApiError } from '../../core/errors.js';
import type {
  createTenantSchema,
  listAccessRequestsQuerySchema,
} from './admin.schemas.js';

export async function listAccessRequests(
  admin: SupabaseClient,
  query: z.infer<typeof listAccessRequestsQuerySchema>
) {
  const { page, pageSize, status } = query;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let req = admin
    .from('access_requests')
    .select(
      'id, institution_name, contact_name, contact_email, contact_role, approx_size, message, status, created_at',
      { count: 'exact' }
    );

  if (status) {
    req = req.eq('status', status);
  }

  const { data, error, count } = await req
    .order('created_at', { ascending: false })
    .range(from, to);

  if (error) throw error;

  return {
    data: (data ?? []).map((r) => ({
      id: r.id,
      institutionName: r.institution_name,
      contactName: r.contact_name,
      workEmail: r.contact_email,
      role: r.contact_role,
      studentCountRange: r.approx_size,
      message: r.message,
      status: r.status,
      createdAt: r.created_at,
    })),
    meta: { page, pageSize, total: count ?? 0 },
  };
}

export async function updateAccessRequestStatus(
  admin: SupabaseClient,
  id: string,
  status: 'approved' | 'rejected'
) {
  const { data, error } = await admin
    .from('access_requests')
    .update({ status })
    .eq('id', id)
    .select('id, status')
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    throw new ApiError(404, 'NOT_FOUND', 'Access request not found.');
  }

  return data;
}

export async function listTenants(admin: SupabaseClient) {
  const { data, error } = await admin
    .from('tenants')
    .select('id, name, slug, allowed_email_domains, status, created_at')
    .is('deleted_at', null)
    .order('created_at', { ascending: false });

  if (error) throw error;

  return (data ?? []).map((t) => ({
    id: t.id,
    name: t.name,
    slug: t.slug,
    allowedEmailDomains: t.allowed_email_domains,
    status: t.status,
    createdAt: t.created_at,
  }));
}

export async function createTenant(
  admin: SupabaseClient,
  actorId: string,
  input: z.infer<typeof createTenantSchema>,
  webUrl: string
) {
  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

  const { data, error } = await admin.rpc('create_tenant_with_admin_invite', {
    p_actor_id: actorId,
    p_name: input.name,
    p_slug: input.slug,
    p_allowed_email_domains: input.allowedEmailDomains,
    p_admin_name: input.adminName,
    p_admin_email: input.adminEmail,
    p_token_hash: tokenHash,
  });

  if (error) {
    if (error.message?.includes('duplicate key') || error.code === '23505') {
      throw new ApiError(409, 'SLUG_CONFLICT', 'An institution with this slug already exists.');
    }
    throw error;
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row) {
    throw new ApiError(500, 'INTERNAL_ERROR', 'Failed to create institution.');
  }

  const cleanWebUrl = webUrl.replace(/\/+$/, '');
  return {
    tenantId: row.tenant_id as string,
    inviteId: row.invite_id as string,
    slug: row.slug as string,
    inviteLink: `${cleanWebUrl}/claim#token=${rawToken}`,
  };
}

export async function updateTenantStatus(
  admin: SupabaseClient,
  actorId: string,
  id: string,
  status: 'active' | 'suspended'
) {
  const { data, error } = await admin.rpc('update_tenant_status_with_audit', {
    p_actor_id: actorId,
    p_tenant_id: id,
    p_status: status,
  });

  if (error) {
    if (error.message?.includes('NOT_FOUND')) {
      throw new ApiError(404, 'NOT_FOUND', 'Institution not found.');
    }
    if (error.message?.includes('FORBIDDEN')) {
      throw new ApiError(403, 'FORBIDDEN', 'Platform admin record not found.');
    }
    if (error.message?.includes('INVALID_INPUT')) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid tenant status.');
    }
    throw error;
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row) {
    throw new ApiError(404, 'NOT_FOUND', 'Institution not found.');
  }

  return {
    id: row.id as string,
    name: row.name as string,
    slug: row.slug as string,
    status: row.status as 'active' | 'suspended',
  };
}
