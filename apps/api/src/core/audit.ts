import type { RequestContext } from './auth.js';

export async function audit(
  ctx: RequestContext,
  action: string,
  entityType: string,
  entityId: string | null = null,
  metadata: Record<string, unknown> = {}
): Promise<void> {
  const { error } = await ctx.userClient.rpc('write_audit', {
    p_action: action,
    p_entity_type: entityType,
    p_entity_id: entityId,
    p_metadata: metadata,
  });

  if (error) {
    throw error;
  }
}
