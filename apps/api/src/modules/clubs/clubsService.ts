import { randomUUID } from 'node:crypto';
import type { RequestContext } from '../../core/auth.js';
import { ApiError } from '../../core/errors.js';
import {
  mapDatabaseError,
  type ActivityType,
  type Club,
  type ClubAnnouncement,
  type ClubCategory,
  type ClubMemberRole,
  type ClubMembership,
  type ClubMemberStatus,
  type StudentActivityLog,
} from '../ops/ops.types.js';

const announcementsStore: ClubAnnouncement[] = [];

export async function listClubs(
  ctx: RequestContext,
  category?: ClubCategory
): Promise<Club[]> {
  let query = ctx.userClient.from('clubs').select('*').order('name');
  if (category) query = query.eq('category', category);
  const { data, error } = await query;
  if (error) throw mapDatabaseError(error);
  return (data ?? []) as Club[];
}

export async function getClubById(
  ctx: RequestContext,
  clubId: string
): Promise<Club & { memberships: ClubMembership[] }> {
  const sb = ctx.userClient;
  const [clubRes, membersRes] = await Promise.all([
    sb.from('clubs').select('*').eq('id', clubId).maybeSingle(),
    sb.from('club_memberships').select('*').eq('club_id', clubId).order('joined_at'),
  ]);

  if (clubRes.error) throw mapDatabaseError(clubRes.error);
  if (!clubRes.data) throw new ApiError(404, 'NOT_FOUND', 'Club not found.');
  if (membersRes.error) throw mapDatabaseError(membersRes.error);

  return {
    ...(clubRes.data as Club),
    memberships: (membersRes.data ?? []) as ClubMembership[],
  };
}

export async function createClub(
  ctx: RequestContext,
  input: {
    name: string;
    category: ClubCategory;
    description?: string | null;
    banner_url?: string | null;
    faculty_coordinator_id?: string | null;
  }
): Promise<Club> {
  const { data, error } = await ctx.userClient
    .from('clubs')
    .insert({
      tenant_id: ctx.tenantId,
      name: input.name,
      category: input.category,
      description: input.description ?? null,
      banner_url: input.banner_url ?? null,
      faculty_coordinator_id: input.faculty_coordinator_id ?? null,
    })
    .select('*')
    .single();
  if (error) throw mapDatabaseError(error);
  return data as Club;
}

export async function updateClub(
  ctx: RequestContext,
  clubId: string,
  input: {
    name?: string;
    category?: ClubCategory;
    description?: string | null;
    banner_url?: string | null;
    faculty_coordinator_id?: string | null;
  }
): Promise<Club> {
  const { data, error } = await ctx.userClient
    .from('clubs')
    .update(input)
    .eq('id', clubId)
    .select('*')
    .maybeSingle();
  if (error) throw mapDatabaseError(error);
  if (!data) throw new ApiError(404, 'NOT_FOUND', 'Club not found.');
  return data as Club;
}

export async function joinClub(
  ctx: RequestContext,
  clubId: string,
  studentUserId: string
): Promise<ClubMembership> {
  const { data, error } = await ctx.userClient
    .from('club_memberships')
    .insert({
      tenant_id: ctx.tenantId,
      club_id: clubId,
      student_user_id: studentUserId,
      role: 'member',
      status: 'pending',
    })
    .select('*')
    .single();
  if (error) throw mapDatabaseError(error);
  return data as ClubMembership;
}

export async function updateClubMembership(
  ctx: RequestContext,
  clubId: string,
  membershipId: string,
  input: { role?: ClubMemberRole; status?: ClubMemberStatus }
): Promise<ClubMembership> {
  const { data, error } = await ctx.userClient
    .from('club_memberships')
    .update(input)
    .eq('id', membershipId)
    .eq('club_id', clubId)
    .select('*')
    .maybeSingle();
  if (error) throw mapDatabaseError(error);
  if (!data) throw new ApiError(404, 'NOT_FOUND', 'Club membership not found.');
  return data as ClubMembership;
}

export async function listClubActivities(
  ctx: RequestContext,
  clubId: string
): Promise<StudentActivityLog[]> {
  const { data, error } = await ctx.userClient
    .from('student_activity_logs')
    .select('*')
    .eq('club_id', clubId)
    .order('activity_date', { ascending: false });
  if (error) throw mapDatabaseError(error);
  return (data ?? []) as StudentActivityLog[];
}

export async function createClubActivity(
  ctx: RequestContext,
  clubId: string,
  input: {
    student_user_id: string;
    title: string;
    activity_type: ActivityType;
    activity_date: string;
  }
): Promise<StudentActivityLog> {
  const { data, error } = await ctx.userClient
    .from('student_activity_logs')
    .insert({
      tenant_id: ctx.tenantId,
      student_user_id: input.student_user_id,
      club_id: clubId,
      title: input.title,
      activity_type: input.activity_type,
      activity_date: input.activity_date,
      verified_by: ctx.userId,
    })
    .select('*')
    .single();
  if (error) throw mapDatabaseError(error);
  return data as StudentActivityLog;
}

export async function listStudentActivities(
  ctx: RequestContext,
  studentId: string
): Promise<
  Array<
    StudentActivityLog & {
      club_name: string | null;
      club_category: ClubCategory | null;
    }
  >
> {
  const sb = ctx.userClient;
  const [actsRes, clubsRes] = await Promise.all([
    sb
      .from('student_activity_logs')
      .select('*')
      .eq('student_user_id', studentId)
      .order('activity_date', { ascending: false }),
    sb.from('clubs').select('id, name, category'),
  ]);

  if (actsRes.error) throw mapDatabaseError(actsRes.error);
  if (clubsRes.error) throw mapDatabaseError(clubsRes.error);

  const clubMap = new Map(
    (clubsRes.data ?? []).map((c) => [c.id as string, c])
  );
  return ((actsRes.data ?? []) as StudentActivityLog[]).map((a) => {
    const club = a.club_id ? clubMap.get(a.club_id) : undefined;
    return {
      ...a,
      club_name: (club?.name as string | undefined) ?? null,
      club_category: (club?.category as ClubCategory | undefined) ?? null,
    };
  });
}

export async function listClubAnnouncements(
  ctx: RequestContext,
  clubId: string
): Promise<ClubAnnouncement[]> {
  const { data: club, error } = await ctx.userClient
    .from('clubs')
    .select('id')
    .eq('id', clubId)
    .maybeSingle();
  if (error) throw mapDatabaseError(error);
  if (!club) throw new ApiError(404, 'NOT_FOUND', 'Club not found.');

  return announcementsStore
    .filter((a) => a.tenant_id === ctx.tenantId && a.club_id === clubId)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function createClubAnnouncement(
  ctx: RequestContext,
  clubId: string,
  input: { title: string; message: string }
): Promise<ClubAnnouncement> {
  const { data: club, error } = await ctx.userClient
    .from('clubs')
    .select('id')
    .eq('id', clubId)
    .maybeSingle();
  if (error) throw mapDatabaseError(error);
  if (!club) throw new ApiError(404, 'NOT_FOUND', 'Club not found.');

  const created: ClubAnnouncement = {
    id: randomUUID(),
    tenant_id: ctx.tenantId,
    club_id: clubId,
    author_user_id: ctx.userId,
    title: input.title,
    message: input.message,
    created_at: new Date().toISOString(),
  };
  announcementsStore.unshift(created);
  return created;
}
