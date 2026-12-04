import { supabase } from '../auth/supabase';

export type AccessRequestStatus = 'new' | 'approved' | 'rejected';
export type TenantStatus = 'active' | 'suspended';

export interface AccessRequestRecord {
  id: string;
  institutionName: string;
  contactName: string;
  workEmail: string;
  role: string;
  studentCountRange: string;
  message: string | null;
  status: AccessRequestStatus;
  createdAt: string;
}

export interface ListAccessRequestsResponse {
  data: AccessRequestRecord[];
  meta: {
    page: number;
    pageSize: number;
    total: number;
  };
}

export interface TenantRecord {
  id: string;
  name: string;
  slug: string;
  allowedEmailDomains: string[];
  status: TenantStatus;
  createdAt: string;
}

export interface CreateTenantInput {
  name: string;
  slug: string;
  allowedEmailDomains: string[];
  adminName: string;
  adminEmail: string;
}

export interface CreateTenantResult {
  tenantId: string;
  inviteId: string;
  slug: string;
  inviteLink: string;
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
  const json = (await res.json()) as T & { error?: { message?: string } };
  if (!res.ok) {
    throw new Error(json.error?.message ?? `Request failed (${res.status}).`);
  }
  return json;
}

export async function listAccessRequests(params: {
  page?: number;
  pageSize?: number;
  status?: AccessRequestStatus;
}): Promise<ListAccessRequestsResponse> {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.pageSize) qs.set('pageSize', String(params.pageSize));
  if (params.status) qs.set('status', params.status);

  const res = await fetch(`${API_BASE}/api/admin/access-requests?${qs.toString()}`, {
    headers: await authHeaders(),
  });
  return handleResponse<ListAccessRequestsResponse>(res);
}

export async function updateAccessRequestStatus(
  id: string,
  status: 'approved' | 'rejected'
): Promise<{ id: string; status: AccessRequestStatus }> {
  const res = await fetch(`${API_BASE}/api/admin/access-requests/${id}`, {
    method: 'PATCH',
    headers: await authHeaders(),
    body: JSON.stringify({ status }),
  });
  const json = await handleResponse<{ data: { id: string; status: AccessRequestStatus } }>(res);
  return json.data;
}

export async function listTenants(): Promise<TenantRecord[]> {
  const res = await fetch(`${API_BASE}/api/admin/tenants`, {
    headers: await authHeaders(),
  });
  const json = await handleResponse<{ data: TenantRecord[] }>(res);
  return json.data;
}

export async function createTenant(input: CreateTenantInput): Promise<CreateTenantResult> {
  const res = await fetch(`${API_BASE}/api/admin/tenants`, {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify(input),
  });
  const json = await handleResponse<{ data: CreateTenantResult }>(res);
  return json.data;
}

export async function updateTenantStatus(
  id: string,
  status: TenantStatus
): Promise<{ id: string; name: string; slug: string; status: TenantStatus }> {
  const res = await fetch(`${API_BASE}/api/admin/tenants/${id}`, {
    method: 'PATCH',
    headers: await authHeaders(),
    body: JSON.stringify({ status }),
  });
  const json = await handleResponse<{
    data: { id: string; name: string; slug: string; status: TenantStatus };
  }>(res);
  return json.data;
}
