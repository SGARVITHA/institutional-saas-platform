import type { RequestContext } from '../../core/auth.js';
import { ApiError } from '../../core/errors.js';
import { mapDatabaseError } from './ops.types.js';

/**
 * Verifies that an `hod` only writes within their assigned department
 * (`departments.hod_user_id = ctx.userId`). `institution_admin` bypasses.
 */
export async function assertDepartmentWriteScope(
  ctx: RequestContext,
  departmentId: string
): Promise<void> {
  if (ctx.role === 'institution_admin') {
    return;
  }
  if (ctx.role !== 'hod') {
    throw new ApiError(
      403,
      'FORBIDDEN',
      'Only institution_admin or scoped hod may modify department resources.'
    );
  }

  const { data: dept, error } = await ctx.userClient
    .from('departments')
    .select('id, hod_user_id')
    .eq('id', departmentId)
    .maybeSingle();

  if (error) throw mapDatabaseError(error);
  if (!dept) throw new ApiError(404, 'NOT_FOUND', 'Department not found.');
  if (dept.hod_user_id !== ctx.userId) {
    throw new ApiError(
      403,
      'FORBIDDEN',
      'HOD can only write resources belonging to their own department.'
    );
  }
}

/**
 * Resolves a batch's owning department and enforces HOD write scope.
 */
export async function assertBatchWriteScope(
  ctx: RequestContext,
  batchId: string
): Promise<void> {
  if (ctx.role === 'institution_admin') {
    return;
  }
  if (ctx.role !== 'hod') {
    throw new ApiError(
      403,
      'FORBIDDEN',
      'Only institution_admin or scoped hod may modify batch enrollments.'
    );
  }

  const { data: batch, error: batchError } = await ctx.userClient
    .from('batches')
    .select('id, program_id')
    .eq('id', batchId)
    .maybeSingle();

  if (batchError) throw mapDatabaseError(batchError);
  if (!batch) throw new ApiError(404, 'NOT_FOUND', 'Batch not found.');

  const { data: program, error: progError } = await ctx.userClient
    .from('programs')
    .select('id, department_id')
    .eq('id', batch.program_id)
    .maybeSingle();

  if (progError) throw mapDatabaseError(progError);
  if (!program) throw new ApiError(404, 'NOT_FOUND', 'Program not found for batch.');

  await assertDepartmentWriteScope(ctx, program.department_id);
}

/**
 * Resolves a program's owning department and enforces HOD write scope.
 */
export async function assertProgramWriteScope(
  ctx: RequestContext,
  programId: string
): Promise<void> {
  if (ctx.role === 'institution_admin') {
    return;
  }
  if (ctx.role !== 'hod') {
    throw new ApiError(
      403,
      'FORBIDDEN',
      'Only institution_admin or scoped hod may create batches.'
    );
  }

  const { data: program, error } = await ctx.userClient
    .from('programs')
    .select('id, department_id')
    .eq('id', programId)
    .maybeSingle();

  if (error) throw mapDatabaseError(error);
  if (!program) throw new ApiError(404, 'NOT_FOUND', 'Program not found.');

  await assertDepartmentWriteScope(ctx, program.department_id);
}

/**
 * Enforces club management permissions:
 * - `institution_admin`: allowed
 * - `faculty` or `student`: allowed ONLY if user is `clubs.faculty_coordinator_id`
 *   OR holds `role IN ('president', 'vice_president')` with `status = 'active'`
 *   in `club_memberships` for `clubId`.
 */
export async function assertClubManagerScope(
  ctx: RequestContext,
  clubId: string
): Promise<void> {
  if (ctx.role === 'institution_admin') {
    return;
  }

  if (ctx.role !== 'faculty' && ctx.role !== 'student') {
    throw new ApiError(
      403,
      'FORBIDDEN',
      'Only institution_admin, club faculty coordinator, or active president/vice_president may manage this club.'
    );
  }

  const { data: club, error: clubError } = await ctx.userClient
    .from('clubs')
    .select('id, faculty_coordinator_id')
    .eq('id', clubId)
    .maybeSingle();

  if (clubError) throw mapDatabaseError(clubError);
  if (!club) throw new ApiError(404, 'NOT_FOUND', 'Club not found.');

  if (club.faculty_coordinator_id === ctx.userId) {
    return;
  }

  const { data: membership, error: memberError } = await ctx.userClient
    .from('club_memberships')
    .select('id')
    .eq('club_id', clubId)
    .eq('student_user_id', ctx.userId)
    .eq('status', 'active')
    .in('role', ['president', 'vice_president'])
    .maybeSingle();

  if (memberError) throw mapDatabaseError(memberError);
  if (!membership) {
    throw new ApiError(
      403,
      'FORBIDDEN',
      'User must be the club faculty_coordinator_id or an active president/vice_president.'
    );
  }
}
