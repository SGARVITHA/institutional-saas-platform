import { describe, expect, it, vi } from 'vitest';
import type { RequestContext } from '../core/auth.js';
import type { EmailProvider } from '../modules/people/emailProvider.js';
import { importCsv, previewCsv } from '../modules/people/people.service.js';

function createMockCtx(overrides?: {
  allowedDomains?: string[];
  existingEmails?: string[];
  rpcImpl?: (fn: string, args: unknown) => Promise<{ data: unknown; error: unknown }>;
}): RequestContext {
  const allowedDomains = overrides?.allowedDomains ?? ['college.edu'];
  const existingEmails = overrides?.existingEmails ?? [];

  const userClient = {
    from: (table: string) => {
      if (table === 'tenants') {
        return {
          select: () => ({
            eq: () => ({
              single: async () => ({
                data: { name: 'Demo College', allowed_email_domains: allowedDomains },
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === 'memberships') {
        return {
          select: () => ({
            eq: () => ({
              is: () => ({
                in: async (_col: string, emails: string[]) => ({
                  data: existingEmails
                    .filter((e) => emails.includes(e))
                    .map((email) => ({ email })),
                  error: null,
                }),
              }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table: ${table}`);
    },
    rpc: overrides?.rpcImpl
      ? overrides.rpcImpl
      : async (_fn: string, args: { p_rows: Array<{ email: string; fullName: string; role: string }> }) => ({
          data: args.p_rows.map((r, idx) => ({
            id: `mem-${idx + 1}`,
            email: r.email,
            full_name: r.fullName,
            role: r.role,
            status: 'active',
            created_at: '2026-12-03T00:00:00Z',
          })),
          error: null,
        }),
  };

  return {
    userId: 'admin-1',
    tenantId: 'tenant-1',
    role: 'institution_admin',
    userClient: userClient as unknown as RequestContext['userClient'],
  };
}

describe('people.service CSV preview & import', () => {
  it('rejects disallowed email domains, invalid emails, invalid roles, duplicates, and existing memberships', async () => {
    const ctx = createMockCtx({
      allowedDomains: ['college.edu'],
      existingEmails: ['existing@college.edu'],
    });

    const result = await previewCsv(ctx, [
      { email: 'valid@college.edu', fullName: 'Valid User', role: 'student' },
      { email: 'bad@gmail.com', fullName: 'Wrong Domain', role: 'student' },
      { email: 'not-an-email', fullName: 'Bad Email', role: 'faculty' },
      { email: 'role@college.edu', fullName: 'Bad Role', role: 'platform_admin' },
      { email: 'valid@college.edu', fullName: 'Duplicate In CSV', role: 'student' },
      { email: 'existing@college.edu', fullName: 'Already Member', role: 'hod' },
    ]);

    expect(result.summary).toEqual({ total: 6, valid: 1, invalid: 5 });
    expect(result.rows[0].valid).toBe(true);
    expect(result.rows[1].errors[0]).toContain('not allowed');
    expect(result.rows[2].errors[0]).toContain('Invalid email');
    expect(result.rows[3].errors[0]).toContain('Invalid role');
    expect(result.rows[4].errors).toContain('Duplicate email in CSV.');
    expect(result.rows[5].errors).toContain('Email already has an active or suspended membership.');
  });

  it('creates memberships on valid import and does not fail if email delivery fails', async () => {
    const ctx = createMockCtx();
    const failingEmailProvider: EmailProvider = {
      sendMembershipAdded: vi.fn().mockRejectedValue(new Error('SMTP down')),
    };

    const res = await importCsv(
      ctx,
      [{ email: 'new@college.edu', fullName: 'New Student', role: 'student' }],
      failingEmailProvider
    );

    expect(res.count).toBe(1);
    expect(res.created[0].email).toBe('new@college.edu');
    expect(failingEmailProvider.sendMembershipAdded).toHaveBeenCalledTimes(1);
  });

  it('maps concurrent duplicate membership error from RPC to 409', async () => {
    const ctx = createMockCtx({
      rpcImpl: async () => ({
        data: null,
        error: { message: 'DUPLICATE_MEMBERSHIP:new@college.edu' },
      }),
    });

    await expect(
      importCsv(ctx, [{ email: 'new@college.edu', fullName: 'New Student', role: 'student' }])
    ).rejects.toMatchObject({ status: 409, code: 'DUPLICATE_MEMBERSHIP' });
  });

  it('maps INVALID_INPUT and INVALID_ROLE errors from RPC to 400 VALIDATION_ERROR', async () => {
    const ctx = createMockCtx({
      rpcImpl: async () => ({
        data: null,
        error: { message: 'INVALID_ROLE:platform_admin' },
      }),
    });

    await expect(
      importCsv(ctx, [{ email: 'new@college.edu', fullName: 'New Student', role: 'student' }])
    ).rejects.toMatchObject({ status: 400, code: 'VALIDATION_ERROR' });
  });
});
