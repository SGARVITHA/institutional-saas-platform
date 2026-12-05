import { ApiError } from './errors.js';

interface DbResult<T> {
  data: T | null;
  error: { code?: string; message: string } | null;
}

/** Turns a Supabase result into data or a documented API error. */
export function unwrap<T>({ data, error }: DbResult<T>): T {
  if (!error) return data as T;
  if (error.code === '42501') throw new ApiError(403, 'FORBIDDEN', 'You do not have permission for this action.');
  if (error.code === 'P0002') throw new ApiError(404, 'NOT_FOUND', error.message);
  if (error.code === '23505') {
    const message = error.message.startsWith('duplicate key') ? 'This record already exists.' : error.message;
    throw new ApiError(409, 'CONFLICT', message);
  }
  if (error.code === 'P0001' || error.code === '23514') throw new ApiError(422, 'RULE_VIOLATION', error.message);
  throw error;
}
