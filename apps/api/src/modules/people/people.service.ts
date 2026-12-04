import type { RequestContext } from '../../core/auth.js';
import { ApiError } from '../../core/errors.js';
import type { EmailProvider } from './emailProvider.js';
import {
  csvRowSchema,
  type InstitutionRole,
  type listMembersQuerySchema,
  type updateMembershipSchema,
} from './people.schemas.js';
import type { z } from 'zod';

export interface CsvPreviewRowResult {
  rowNumber: number;
  email: string;
  fullName: string;
  role: string;
  valid: boolean;
  errors: string[];
}

export interface CsvPreviewResult {
  rows: CsvPreviewRowResult[];
  summary: {
    total: number;
    valid: number;
    invalid: number;
  };
}

export interface CreatedMembership {
  id: string;
  email: string;
  fullName: string;
  role: InstitutionRole;
  status: 'active' | 'suspended';
  createdAt: string;
}

async function getTenantConfig(ctx: RequestContext): Promise<{
  name: string;
  allowedDomains: string[];
}> {
  const { data, error } = await ctx.userClient
    .from('tenants')
    .select('name, allowed_email_domains')
    .eq('id', ctx.tenantId)
    .single();

  if (error || !data) {
    throw new ApiError(404, 'TENANT_NOT_FOUND', 'Institution not found.');
  }

  return {
    name: data.name as string,
    allowedDomains: Array.isArray(data.allowed_email_domains)
      ? (data.allowed_email_domains as string[]).map((d) => d.toLowerCase())
      : [],
  };
}

export async function previewCsv(
  ctx: RequestContext,
  rawRows: Record<string, unknown>[]
): Promise<CsvPreviewResult> {
  const { allowedDomains } = await getTenantConfig(ctx);

  const normalizedEmails = Array.from(
    new Set(
      rawRows
        .map((r) => (typeof r.email === 'string' ? r.email.trim().toLowerCase() : ''))
        .filter((e) => e.length > 0)
    )
  );

  let existingEmails = new Set<string>();
  if (normalizedEmails.length > 0) {
    const { data: existingMembers, error: existingErr } = await ctx.userClient
      .from('memberships')
      .select('email')
      .eq('tenant_id', ctx.tenantId)
      .is('deleted_at', null)
      .in('email', normalizedEmails);

    if (existingErr) throw existingErr;

    existingEmails = new Set(
      (existingMembers ?? []).map((m) => String(m.email).toLowerCase().trim())
    );
  }
  const seenInCsv = new Set<string>();

  const rows: CsvPreviewRowResult[] = rawRows.map((raw, index) => {
    const rowNumber = index + 1;
    const rawEmail = typeof raw.email === 'string' ? raw.email.trim().toLowerCase() : '';
    const rawName = typeof raw.fullName === 'string' ? raw.fullName.trim() : '';
    const rawRole = typeof raw.role === 'string' ? raw.role.trim() : '';

    const errors: string[] = [];
    const parsed = csvRowSchema.safeParse({
      email: rawEmail,
      fullName: rawName,
      role: rawRole,
    });

    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        errors.push(issue.message);
      }
    }

    if (rawEmail) {
      const domain = rawEmail.split('@')[1] ?? '';
      if (allowedDomains.length > 0 && domain && !allowedDomains.includes(domain)) {
        errors.push(`Email domain "${domain}" is not allowed for this institution.`);
      }
      if (seenInCsv.has(rawEmail)) {
        errors.push('Duplicate email in CSV.');
      }
      if (existingEmails.has(rawEmail)) {
        errors.push('Email already has an active or suspended membership.');
      }
      seenInCsv.add(rawEmail);
    }

    return {
      rowNumber,
      email: rawEmail,
      fullName: rawName,
      role: rawRole,
      valid: errors.length === 0,
      errors,
    };
  });

  const valid = rows.filter((r) => r.valid).length;
  return {
    rows,
    summary: {
      total: rows.length,
      valid,
      invalid: rows.length - valid,
    },
  };
}

function mapBatchRpcError(err: { message?: string }): never {
  const msg = err.message ?? '';
  if (msg.includes('DUPLICATE_MEMBERSHIP:')) {
    const email = msg.split('DUPLICATE_MEMBERSHIP:')[1]?.trim() ?? '';
    throw new ApiError(409, 'DUPLICATE_MEMBERSHIP', `Membership already exists for ${email}.`);
  }
  if (msg.includes('ALREADY_MEMBER_OTHER_TENANT:')) {
    const email = msg.split('ALREADY_MEMBER_OTHER_TENANT:')[1]?.trim() ?? '';
    throw new ApiError(
      409,
      'ALREADY_MEMBER_OTHER_TENANT',
      `${email} is already linked to another institution.`
    );
  }
  if (msg.includes('INVALID_INPUT:')) {
    const detail = msg.split('INVALID_INPUT:')[1]?.trim() ?? 'Invalid input.';
    throw new ApiError(400, 'VALIDATION_ERROR', detail);
  }
  if (msg.includes('INVALID_ROLE:')) {
    const role = msg.split('INVALID_ROLE:')[1]?.trim() ?? '';
    throw new ApiError(400, 'VALIDATION_ERROR', `Invalid role: ${role}`);
  }
  if (msg.includes('FORBIDDEN')) {
    throw new ApiError(403, 'FORBIDDEN', 'Institution admin role required.');
  }
  throw err;
}

export async function importCsv(
  ctx: RequestContext,
  rows: Array<{ email: string; fullName: string; role: InstitutionRole }>,
  emailProvider?: EmailProvider
): Promise<{ created: CreatedMembership[]; count: number }> {
  const preview = await previewCsv(ctx, rows);
  if (preview.summary.invalid > 0) {
    throw new ApiError(422, 'CSV_VALIDATION_FAILED', 'CSV contains invalid rows.', {
      summary: preview.summary,
      rows: preview.rows.filter((r) => !r.valid),
    });
  }

  const { name: tenantName } = await getTenantConfig(ctx);

  const { data, error } = await ctx.userClient.rpc('create_memberships_batch', {
    p_rows: rows,
  });

  if (error) {
    mapBatchRpcError(error);
  }

  const created: CreatedMembership[] = (data ?? []).map((row: Record<string, unknown>) => ({
    id: String(row.id),
    email: String(row.email),
    fullName: String(row.full_name),
    role: row.role as InstitutionRole,
    status: row.status as 'active' | 'suspended',
    createdAt: String(row.created_at),
  }));

  if (emailProvider) {
    await Promise.allSettled(
      created.map((member) =>
        emailProvider.sendMembershipAdded({
          to: member.email,
          fullName: member.fullName,
          role: member.role,
          tenantName,
        })
      )
    );
  }

  return { created, count: created.length };
}

export async function createPerson(
  ctx: RequestContext,
  input: { email: string; fullName: string; role: InstitutionRole },
  emailProvider?: EmailProvider
): Promise<CreatedMembership> {
  const result = await importCsv(ctx, [input], emailProvider);
  return result.created[0];
}

export async function listMembers(
  ctx: RequestContext,
  query: z.infer<typeof listMembersQuerySchema>
) {
  const { page, pageSize, search, role, status } = query;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let req = ctx.userClient
    .from('memberships')
    .select('id, user_id, email, full_name, role, status, created_at, updated_at', {
      count: 'exact',
    })
    .eq('tenant_id', ctx.tenantId)
    .is('deleted_at', null);

  if (role) req = req.eq('role', role);
  if (status) req = req.eq('status', status);
  if (search) {
    req = req.or(`email.ilike.%${search}%,full_name.ilike.%${search}%`);
  }

  const { data, error, count } = await req
    .order('created_at', { ascending: false })
    .range(from, to);

  if (error) throw error;

  return {
    data: (data ?? []).map((m) => ({
      id: m.id,
      userId: m.user_id,
      email: m.email,
      fullName: m.full_name,
      role: m.role,
      status: m.status,
      createdAt: m.created_at,
      updatedAt: m.updated_at,
    })),
    meta: {
      page,
      pageSize,
      total: count ?? 0,
    },
  };
}

export async function getMember(ctx: RequestContext, id: string) {
  const { data, error } = await ctx.userClient
    .from('memberships')
    .select('id, user_id, email, full_name, role, status, created_at, updated_at')
    .eq('id', id)
    .eq('tenant_id', ctx.tenantId)
    .is('deleted_at', null)
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    throw new ApiError(404, 'NOT_FOUND', 'Member not found.');
  }

  return {
    id: data.id,
    userId: data.user_id,
    email: data.email,
    fullName: data.full_name,
    role: data.role,
    status: data.status,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  };
}

export async function updateMembership(
  ctx: RequestContext,
  id: string,
  input: z.infer<typeof updateMembershipSchema>
) {
  const patch: Record<string, unknown> = {};
  if (input.role !== undefined) patch.role = input.role;
  if (input.fullName !== undefined) patch.full_name = input.fullName;

  const { data, error } = await ctx.userClient
    .from('memberships')
    .update(patch)
    .eq('id', id)
    .eq('tenant_id', ctx.tenantId)
    .is('deleted_at', null)
    .select('id, user_id, email, full_name, role, status, created_at, updated_at')
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    throw new ApiError(404, 'NOT_FOUND', 'Member not found.');
  }

  return {
    id: data.id,
    userId: data.user_id,
    email: data.email,
    fullName: data.full_name,
    role: data.role,
    status: data.status,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  };
}

export async function setMembershipStatus(
  ctx: RequestContext,
  id: string,
  status: 'active' | 'suspended'
) {
  const { data, error } = await ctx.userClient
    .from('memberships')
    .update({ status })
    .eq('id', id)
    .eq('tenant_id', ctx.tenantId)
    .is('deleted_at', null)
    .select('id, user_id, email, full_name, role, status, created_at, updated_at')
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    throw new ApiError(404, 'NOT_FOUND', 'Member not found.');
  }

  return {
    id: data.id,
    userId: data.user_id,
    email: data.email,
    fullName: data.full_name,
    role: data.role,
    status: data.status,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  };
}
