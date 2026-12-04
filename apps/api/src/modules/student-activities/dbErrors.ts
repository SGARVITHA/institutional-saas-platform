import { ApiError } from '../../core/errors.js';

interface DbErrorLike {
  code?: unknown;
  message?: unknown;
}

const RAISED: Record<string, { status: number; message: string }> = {
  NOT_AUTHORIZED: { status: 403, message: 'You do not have permission for this action.' },
  CLUB_NOT_COORDINATED: { status: 403, message: 'You do not coordinate the selected club.' },
  CLUB_NOT_FOUND: { status: 404, message: 'Club not found.' },
  MEMBERSHIP_NOT_FOUND: { status: 404, message: 'Club membership not found.' },
  ACTIVITY_NOT_FOUND: { status: 404, message: 'Activity not found.' },
  ASSIGNMENT_NOT_FOUND: { status: 404, message: 'Assigned activity not found.' },
  ENTRY_NOT_FOUND: { status: 404, message: 'Activity log entry not found.' },
  ALREADY_MEMBER: {
    status: 409,
    message: 'You already have a pending or active membership in this club.',
  },
  MEMBERSHIP_NOT_PENDING: {
    status: 409,
    message: 'This membership request has already been decided.',
  },
  ENTRY_NOT_PENDING: {
    status: 409,
    message: 'This activity entry has already been reviewed.',
  },
  ALREADY_REVIEWED: {
    status: 409,
    message: 'This submission has already been reviewed.',
  },
  ALREADY_SUBMITTED: {
    status: 409,
    message: 'Cannot remove a student who has already submitted or been reviewed.',
  },
  CLUB_FULL: { status: 422, message: 'This club has reached its maximum member limit.' },
  NOT_A_CLUB_MEMBER: {
    status: 422,
    message: 'You must be an active member of a club to link it to an entry.',
  },
  COORDINATOR_NOT_FOUND: {
    status: 422,
    message: 'Coordinator must be an active faculty member or HOD of your institution.',
  },
  SELF_REVIEW_NOT_ALLOWED: {
    status: 422,
    message: 'You cannot verify your own activity entry.',
  },
  STUDENT_NOT_FOUND: {
    status: 422,
    message: 'One or more selected students are not active students in your institution.',
  },
  NO_STUDENTS: { status: 422, message: 'No eligible students matched the selected target.' },
  ACTIVITY_CLOSED: {
    status: 422,
    message: 'This assigned activity is closed or cancelled.',
  },
  DEADLINE_PASSED: {
    status: 422,
    message: 'The submission due date for this activity has passed.',
  },
  INVALID_DECISION: { status: 400, message: 'Invalid decision or missing rejection note.' },
  INVALID_OUTCOME: { status: 400, message: 'Invalid review outcome.' },
};

/**
 * Translates Postgres / PostgREST errors from student-activities tables and
 * SECURITY DEFINER functions into ApiError responses.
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

  if (code === '23505') {
    return new ApiError(409, 'CONFLICT', 'A record with these details already exists.');
  }

  if (code === '23514') {
    return new ApiError(400, 'VALIDATION_ERROR', 'One or more values are out of range.');
  }

  return err;
}
