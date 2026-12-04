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
