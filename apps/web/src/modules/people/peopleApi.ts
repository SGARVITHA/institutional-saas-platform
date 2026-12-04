import { supabase } from '../auth/supabase';
import type { CsvPreviewRow, ParsedCsvRow } from './csvUtils';

export type InstitutionRole =
  | 'institution_admin'
  | 'hod'
  | 'faculty'
  | 'student'
  | 'placement_officer';

export interface MemberRecord {
  id: string;
  userId: string | null;
  email: string;
  fullName: string;
  role: InstitutionRole;
  status: 'active' | 'suspended';
  createdAt: string;
  updatedAt: string;
}

export interface ListMembersResponse {
  data: MemberRecord[];
  meta: {
    page: number;
    pageSize: number;
    total: number;
  };
}

export interface CsvPreviewResponse {
  rows: CsvPreviewRow[];
  summary: {
    total: number;
    valid: number;
    invalid: number;
  };
}

const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

async function authHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) {
    throw new Error('Not authenticated.');
  }
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

async function handleResponse<T>(res: Response): Promise<T> {
  const json = (await res.json()) as { data?: T; error?: { message?: string } };
  if (!res.ok) {
    throw new Error(json.error?.message ?? `Request failed (${res.status}).`);
  }
  return json as T;
}

export async function listMembers(params: {
  page?: number;
  pageSize?: number;
  search?: string;
  role?: string;
  status?: string;
}): Promise<ListMembersResponse> {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.pageSize) qs.set('pageSize', String(params.pageSize));
  if (params.search) qs.set('search', params.search);
  if (params.role) qs.set('role', params.role);
  if (params.status) qs.set('status', params.status);

  const res = await fetch(`${API_BASE}/api/people?${qs.toString()}`, {
    headers: await authHeaders(),
  });
  return handleResponse<ListMembersResponse>(res);
}

export async function createPerson(input: ParsedCsvRow): Promise<MemberRecord> {
  const res = await fetch(`${API_BASE}/api/people`, {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify(input),
  });
  const json = await handleResponse<{ data: MemberRecord }>(res);
  return json.data;
}

export async function previewPeopleCsv(rows: ParsedCsvRow[]): Promise<CsvPreviewResponse> {
  const res = await fetch(`${API_BASE}/api/people/import/preview`, {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify({ rows }),
  });
  const json = await handleResponse<{ data: CsvPreviewResponse }>(res);
  return json.data;
}

export async function importPeopleCsv(
  rows: ParsedCsvRow[]
): Promise<{ created: MemberRecord[]; count: number }> {
  const res = await fetch(`${API_BASE}/api/people/import`, {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify({ rows }),
  });
  const json = await handleResponse<{ data: { created: MemberRecord[]; count: number } }>(res);
  return json.data;
}

export async function updateMembership(
  id: string,
  input: { role?: InstitutionRole; fullName?: string }
): Promise<MemberRecord> {
  const res = await fetch(`${API_BASE}/api/people/${id}`, {
    method: 'PATCH',
    headers: await authHeaders(),
    body: JSON.stringify(input),
  });
  const json = await handleResponse<{ data: MemberRecord }>(res);
  return json.data;
}

export async function deactivateMembership(id: string): Promise<MemberRecord> {
  const res = await fetch(`${API_BASE}/api/people/${id}/deactivate`, {
    method: 'POST',
    headers: await authHeaders(),
  });
  const json = await handleResponse<{ data: MemberRecord }>(res);
  return json.data;
}

export async function reactivateMembership(id: string): Promise<MemberRecord> {
  const res = await fetch(`${API_BASE}/api/people/${id}/reactivate`, {
    method: 'POST',
    headers: await authHeaders(),
  });
  const json = await handleResponse<{ data: MemberRecord }>(res);
  return json.data;
}
