import type { SupabaseClient } from '@supabase/supabase-js';

export interface RateLimiter {
  consume(key: string, maxRequests: number, windowSeconds: number): Promise<boolean>;
}

export class SupabaseRateLimiter implements RateLimiter {
  private readonly getClient: () => SupabaseClient;

  constructor(getClient: () => SupabaseClient) {
    this.getClient = getClient;
  }

  async consume(key: string, maxRequests: number, windowSeconds: number): Promise<boolean> {
    const client = this.getClient();
    const { data, error } = await client.rpc('check_public_rate_limit', {
      p_key: key,
      p_max_requests: maxRequests,
      p_window_seconds: windowSeconds,
    });

    if (error) {
      throw error;
    }

    return Boolean(data);
  }
}
