import type { RequestContext } from '../../core/auth.js';

/**
 * Display names for a set of user ids. Always read from public.people
 * (AGENTS.md rule 5), never from public.profiles.
 */
export async function lookupNames(
  ctx: RequestContext,
  ids: string[]
): Promise<Map<string, string>> {
  const unique = Array.from(new Set(ids.filter(Boolean)));
  const names = new Map<string, string>();
  if (unique.length === 0) return names;

  const { data, error } = await ctx.userClient
    .from('people')
    .select('id, full_name')
    .in('id', unique);

  if (error) throw error;

  for (const p of (data ?? []) as { id: string; full_name: string }[]) {
    names.set(p.id, p.full_name);
  }
  return names;
}

export async function listCoordinatedClubIds(ctx: RequestContext): Promise<Set<string>> {
  const { data, error } = await ctx.userClient
    .from('clubs')
    .select('id')
    .eq('tenant_id', ctx.tenantId)
    .eq('coordinator_id', ctx.userId)
    .is('deleted_at', null);

  if (error) throw error;
  return new Set(((data ?? []) as { id: string }[]).map((c) => c.id));
}
