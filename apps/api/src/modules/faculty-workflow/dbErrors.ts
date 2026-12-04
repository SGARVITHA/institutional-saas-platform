import { ApiError } from '../../core/errors.js';

interface DbErrorLike {
  code?: unknown;
  message?: unknown;
}

/** Error codes raised by the faculty workflow SQL functions and triggers. */
const RAISED: Record<string, { status: number; message: string }> = {
  NOT_AUTHORIZED: { status: 403, message: 'You do not have permission for this action.' },
  LEAVE_NOT_FOUND: { status: 404, message: 'Leave request not found.' },
  LEAVE_NOT_PENDING: { status: 409, message: 'This leave request has already been decided.' },
  LEAVE_NOT_CANCELLABLE: {
    status: 422,
    message: 'Only pending leave, or approved leave that has not started, can be cancelled.',
  },
  SELF_REVIEW_NOT_ALLOWED: {
    status: 422,
    message: 'You cannot review your own leave request.',
  },
  INVALID_DECISION: { status: 400, message: 'Decision must be approved or rejected.' },
  FACULTY_NOT_FOUND: {
    status: 422,
    message: 'The selected person is not an active faculty member or HOD of your institution.',
  },
};

/**
 * Turns a Postgres / PostgREST error into an ApiError with the project's
 * error codes. Unknown errors are returned unchanged for the shared handler.
 */
export function mapDbError(err: unknown): unknown {
  if (typeof err !== 'object' || err === null) return err;
  const { code, message } = err as DbErrorLike;
  const msg = typeof message === 'string' ? message : '';

  if (code === 'P0001') {
    const key = Object.keys(RAISED).find((k) => msg === k || msg.startsWith(`${k}:`));
    if (key) {
      const mapped = RAISED[key];
      return new ApiError(mapped.status, key, mapped.message);
    }
  }

  if (code === '23P01') {
    return new ApiError(
      409,
      'LEAVE_OVERLAP',
      'You already have a pending or approved leave request covering some of these dates.'
    );
  }

  if (code === '23505') {
    return new ApiError(
      409,
      'ASSIGNMENT_CONFLICT',
      'This course section is already assigned for that term.'
    );
  }

  if (code === '23514') {
    return new ApiError(400, 'VALIDATION_ERROR', 'One or more values are out of range.');
  }

  return err;
}
