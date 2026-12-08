import { supabase } from '../auth/supabase';
import { isPrototypeSession, protoApi } from './prototypeStore';

export type CompanyStatus = 'active' | 'archived';
export type JobType = 'full_time' | 'internship' | 'internship_to_ppo';
export type DriveStatus = 'draft' | 'published' | 'closed' | 'archived';
export type ApplicationStatus =
  | 'applied'
  | 'shortlisted'
  | 'assessment'
  | 'interview'
  | 'selected'
  | 'rejected'
  | 'withdrawn';
export type AcademicDataSource = 'academic_module' | 'synthetic_adapter';

export interface AcademicCatalog {
  departments: string[];
  programs: string[];
  batches: string[];
  graduationYears: number[];
  academicDataSource: AcademicDataSource;
  dependencyNote: string;
}

export interface CompanyRecord {
  id: string;
  name: string;
  industry: string;
  website: string | null;
  location: string;
  description: string | null;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  status: CompanyStatus;
  createdAt: string;
  updatedAt: string;
  driveCount?: number;
  selectedCount?: number;
}

export interface EligibilityRules {
  allowedDepartments: string[];
  allowedPrograms: string[];
  allowedBatches: string[];
  graduationYears: number[];
  minCgpa: number;
  maxBacklogs: number;
  additionalNotes: string | null;
}

export interface DriveRecord {
  id: string;
  companyId: string;
  companyName: string;
  companyIndustry?: string;
  title: string;
  jobDescription: string;
  jobType: JobType;
  workLocation: string;
  packageCtc: string;
  packageNumeric: number | null;
  positionsAvailable: number;
  applicationOpenAt: string;
  applicationCloseAt: string;
  driveDate: string | null;
  interviewDate: string | null;
  status: DriveStatus;
  createdAt: string;
  updatedAt: string;
  eligibility?: EligibilityRules;
  applicationCount?: number;
  selectedCount?: number;
  eligibleStudentCount?: number;
}

export interface ApplicationHistoryEntry {
  id: string;
  fromStatus: ApplicationStatus | null;
  toStatus: ApplicationStatus;
  changedBy: string | null;
  changedByName: string | null;
  note: string | null;
  changedAt: string;
}

export interface ApplicationRecord {
  id: string;
  driveId: string;
  driveTitle: string;
  companyId: string;
  companyName: string;
  jobType: JobType;
  packageCtc: string;
  driveDate: string | null;
  interviewDate: string | null;
  studentId: string;
  studentName: string;
  studentRegNo: string;
  studentDepartment: string;
  studentProgram: string;
  studentBatch: string;
  studentCgpa: number;
  status: ApplicationStatus;
  studentNote: string | null;
  officerNote: string | null;
  offerCtc: string | null;
  appliedAt: string;
  withdrawnAt: string | null;
  statusUpdatedAt: string;
  history?: ApplicationHistoryEntry[];
}

export interface AnnouncementRecord {
  id: string;
  driveId: string | null;
  driveTitle: string | null;
  title: string;
  body: string;
  audienceDepartments: string[];
  publishedAt: string;
}

export interface StudentAcademicProfile {
  studentId: string;
  fullName: string;
  regNo: string;
  department: string;
  program: string;
  batch: string;
  graduationYear: number;
  cgpa: number;
  activeBacklogs: number;
  academicDataSource: AcademicDataSource;
}

export interface EligibilityRosterResponse {
  driveId: string;
  driveTitle: string;
  rules: EligibilityRules;
  academicDataSource: AcademicDataSource;
  summary: {
    totalStudents: number;
    eligibleCount: number;
    ineligibleCount: number;
  };
  students: Array<
    StudentAcademicProfile & {
      eligible: boolean;
      reasons: string[];
    }
  >;
}

export interface OfficerDashboardResponse {
  metrics: {
    totalCompanies: number;
    activeCompanies: number;
    totalDrives: number;
    publishedDrives: number;
    upcomingDrives: number;
    totalApplications: number;
    activeApplications: number;
    totalStudents: number;
    studentsPlaced: number;
    studentsNotPlaced: number;
    placementPercentage: number | null;
  };
  statusDistribution: Record<ApplicationStatus, number>;
  departmentStats: Array<{
    department: string;
    totalStudents: number;
    placed: number;
    applications: number;
    placementRate: number;
  }>;
  topCompanies: Array<{
    id: string;
    name: string;
    offers: number;
    applications: number;
  }>;
  recentActivities: Array<{
    id: string;
    title: string;
    meta: string;
    status: ApplicationStatus;
  }>;
  upcomingEvents: Array<{
    id: string;
    title: string;
    dateIso: string;
    day: string;
    month: string;
    time: string;
    location: string;
  }>;
  monthlyTrends: Array<{
    label: string;
    applications: number;
    selected: number;
  }>;
  announcements: AnnouncementRecord[];
  academicDataSource: AcademicDataSource;
}

export interface StudentDriveItem extends DriveRecord {
  eligible: boolean;
  eligibilityReasons: string[];
  myApplication: ApplicationRecord | null;
}

export interface StudentOverviewResponse {
  student: StudentAcademicProfile | null;
  academicDataSource: AcademicDataSource;
  drives: StudentDriveItem[];
  applications: ApplicationRecord[];
  selectedPlacements: ApplicationRecord[];
  upcomingInterviews: ApplicationRecord[];
  announcements: AnnouncementRecord[];
}

export interface PlacementAnalyticsResponse {
  academicDataSource: AcademicDataSource;
  companyStats: Array<{
    companyId: string;
    companyName: string;
    industry: string;
    drivesCount: number;
    applications: number;
    selected: number;
    rejected: number;
  }>;
  driveStats: Array<{
    driveId: string;
    title: string;
    companyName: string;
    status: DriveStatus;
    positionsAvailable: number;
    applications: number;
    shortlisted: number;
    selected: number;
    rejected: number;
    selectionRate: number;
  }>;
  departmentStats: Array<{
    department: string;
    totalStudents: number;
    placed: number;
    applications: number;
    selectedOffers: number;
    placementRate: number;
  }>;
  batchStats: Array<{
    batch: string;
    graduationYear: number;
    totalStudents: number;
    placed: number;
    applications: number;
    placementRate: number;
  }>;
  funnel: {
    applied: number;
    shortlisted: number;
    assessment: number;
    interview: number;
    selected: number;
    rejected: number;
    withdrawn: number;
  };
  trends: Array<{
    label: string;
    applications: number;
    selected: number;
  }>;
}

const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:3001';

async function authHeaders(includeJson = true): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) {
    throw new Error('Not authenticated.');
  }
  return includeJson
    ? { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }
    : { Authorization: `Bearer ${token}` };
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      ...(await authHeaders(Boolean(init?.body))),
      ...(init?.headers ?? {}),
    },
  });
  const json = (await res.json().catch(() => ({}))) as {
    data?: T;
    error?: { message?: string };
  };
  if (!res.ok) {
    throw new Error(json.error?.message ?? `Request failed (${res.status}).`);
  }
  return json as T;
}

export async function getPlacementCatalog(): Promise<AcademicCatalog> {
  if (isPrototypeSession()) return protoApi.getCatalog();
  const res = await requestJson<{ data: AcademicCatalog }>('/api/placements/catalog');
  return res.data;
}

export async function getPlacementDashboard(): Promise<OfficerDashboardResponse> {
  if (isPrototypeSession()) return protoApi.getDashboard();
  const res = await requestJson<{ data: OfficerDashboardResponse }>('/api/placements/dashboard');
  return res.data;
}

export async function getStudentPlacementOverview(): Promise<StudentOverviewResponse> {
  if (isPrototypeSession()) return protoApi.getStudentOverview();
  const res = await requestJson<{ data: StudentOverviewResponse }>(
    '/api/placements/student/overview'
  );
  return res.data;
}

export async function listCompanies(params: {
  page?: number;
  pageSize?: number;
  search?: string;
  industry?: string;
  status?: string;
}): Promise<{ data: CompanyRecord[]; meta: { page: number; pageSize: number; total: number } }> {
  if (isPrototypeSession()) return protoApi.listCompanies(params);
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.pageSize) qs.set('pageSize', String(params.pageSize));
  if (params.search) qs.set('search', params.search);
  if (params.industry) qs.set('industry', params.industry);
  if (params.status) qs.set('status', params.status);
  return requestJson(`/api/placements/companies?${qs.toString()}`);
}

export async function getCompanyDetail(id: string): Promise<{
  company: CompanyRecord;
  drives: DriveRecord[];
  history: { totalDrives: number; totalApplications: number; totalSelected: number };
}> {
  if (isPrototypeSession()) return protoApi.getCompanyDetail(id);
  const res = await requestJson<{
    data: {
      company: CompanyRecord;
      drives: DriveRecord[];
      history: { totalDrives: number; totalApplications: number; totalSelected: number };
    };
  }>(`/api/placements/companies/${id}`);
  return res.data;
}

export interface CompanyPayload {
  name: string;
  industry: string;
  website?: string | null;
  location: string;
  description?: string | null;
  contactName?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
}

export async function createCompany(payload: CompanyPayload): Promise<CompanyRecord> {
  if (isPrototypeSession()) return protoApi.createCompany(payload);
  const res = await requestJson<{ data: CompanyRecord }>('/api/placements/companies', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function updateCompany(
  id: string,
  payload: Partial<CompanyPayload>
): Promise<CompanyRecord> {
  if (isPrototypeSession()) return protoApi.updateCompany(id, payload);
  const res = await requestJson<{ data: CompanyRecord }>(`/api/placements/companies/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function archiveCompany(id: string): Promise<CompanyRecord> {
  if (isPrototypeSession()) return protoApi.setCompanyStatus(id, 'archived');
  const res = await requestJson<{ data: CompanyRecord }>(
    `/api/placements/companies/${id}/archive`,
    { method: 'POST' }
  );
  return res.data;
}

export async function restoreCompany(id: string): Promise<CompanyRecord> {
  if (isPrototypeSession()) return protoApi.setCompanyStatus(id, 'active');
  const res = await requestJson<{ data: CompanyRecord }>(
    `/api/placements/companies/${id}/restore`,
    { method: 'POST' }
  );
  return res.data;
}

export async function listDrives(params: {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: string;
  jobType?: string;
  companyId?: string;
}): Promise<{ data: DriveRecord[]; meta: { page: number; pageSize: number; total: number } }> {
  if (isPrototypeSession()) return protoApi.listDrives(params);
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.pageSize) qs.set('pageSize', String(params.pageSize));
  if (params.search) qs.set('search', params.search);
  if (params.status) qs.set('status', params.status);
  if (params.jobType) qs.set('jobType', params.jobType);
  if (params.companyId) qs.set('companyId', params.companyId);
  return requestJson(`/api/placements/drives?${qs.toString()}`);
}

export async function getDriveDetail(id: string): Promise<{
  drive: DriveRecord;
  company: CompanyRecord | null;
  eligibilitySummary: {
    eligibleCount: number;
    ineligibleCount: number;
    totalStudents: number;
    academicDataSource: AcademicDataSource;
  } | null;
}> {
  if (isPrototypeSession()) return protoApi.getDriveDetail(id);
  const res = await requestJson<{
    data: {
      drive: DriveRecord;
      company: CompanyRecord | null;
      eligibilitySummary: {
        eligibleCount: number;
        ineligibleCount: number;
        totalStudents: number;
        academicDataSource: AcademicDataSource;
      } | null;
    };
  }>(`/api/placements/drives/${id}`);
  return res.data;
}

export interface DrivePayload {
  companyId: string;
  title: string;
  jobDescription: string;
  jobType: JobType;
  workLocation: string;
  packageCtc: string;
  packageNumeric?: number | null;
  positionsAvailable: number;
  applicationOpenAt: string;
  applicationCloseAt: string;
  driveDate?: string | null;
  interviewDate?: string | null;
  eligibility?: EligibilityRules;
}

export async function createDrive(payload: DrivePayload): Promise<DriveRecord> {
  if (isPrototypeSession()) return protoApi.createDrive(payload);
  const res = await requestJson<{ data: DriveRecord }>('/api/placements/drives', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function updateDrive(id: string, payload: Partial<DrivePayload>): Promise<DriveRecord> {
  if (isPrototypeSession()) return protoApi.updateDrive(id, payload);
  const res = await requestJson<{ data: DriveRecord }>(`/api/placements/drives/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function transitionDriveStatus(
  id: string,
  action: 'publish' | 'unpublish' | 'close' | 'archive'
): Promise<DriveRecord> {
  if (isPrototypeSession()) return protoApi.transitionDriveStatus(id, action);
  const res = await requestJson<{ data: DriveRecord }>(`/api/placements/drives/${id}/${action}`, {
    method: 'POST',
  });
  return res.data;
}

export async function getDriveEligibility(id: string): Promise<EligibilityRosterResponse> {
  if (isPrototypeSession()) return protoApi.getDriveEligibility(id);
  const res = await requestJson<{ data: EligibilityRosterResponse }>(
    `/api/placements/drives/${id}/eligibility`
  );
  return res.data;
}

export async function updateDriveEligibility(
  id: string,
  rules: EligibilityRules
): Promise<EligibilityRules> {
  if (isPrototypeSession()) return protoApi.updateDriveEligibility(id, rules);
  const res = await requestJson<{ data: EligibilityRules }>(
    `/api/placements/drives/${id}/eligibility`,
    {
      method: 'PUT',
      body: JSON.stringify(rules),
    }
  );
  return res.data;
}

export async function applyToDrive(driveId: string, studentNote?: string): Promise<ApplicationRecord> {
  if (isPrototypeSession()) return protoApi.applyToDrive(driveId, studentNote);
  const res = await requestJson<{ data: ApplicationRecord }>(
    `/api/placements/drives/${driveId}/apply`,
    {
      method: 'POST',
      body: JSON.stringify({ studentNote: studentNote || null }),
    }
  );
  return res.data;
}

export async function listApplications(params: {
  page?: number;
  pageSize?: number;
  driveId?: string;
  status?: string;
  department?: string;
  search?: string;
}): Promise<{
  data: ApplicationRecord[];
  meta: { page: number; pageSize: number; total: number };
}> {
  if (isPrototypeSession()) return protoApi.listApplications(params);
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.pageSize) qs.set('pageSize', String(params.pageSize));
  if (params.driveId) qs.set('driveId', params.driveId);
  if (params.status) qs.set('status', params.status);
  if (params.department) qs.set('department', params.department);
  if (params.search) qs.set('search', params.search);
  return requestJson(`/api/placements/applications?${qs.toString()}`);
}

export async function getApplicationDetail(id: string): Promise<ApplicationRecord> {
  if (isPrototypeSession()) return protoApi.getApplicationDetail(id);
  const res = await requestJson<{ data: ApplicationRecord }>(
    `/api/placements/applications/${id}`
  );
  return res.data;
}

export async function updateApplicationStatus(
  id: string,
  payload: { status: ApplicationStatus; officerNote?: string | null; offerCtc?: string | null }
): Promise<ApplicationRecord> {
  if (isPrototypeSession()) return protoApi.updateApplicationStatus(id, payload);
  const res = await requestJson<{ data: ApplicationRecord }>(
    `/api/placements/applications/${id}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }
  );
  return res.data;
}

export async function withdrawApplication(id: string, reason?: string): Promise<ApplicationRecord> {
  if (isPrototypeSession()) return protoApi.withdrawApplication(id, reason);
  const res = await requestJson<{ data: ApplicationRecord }>(
    `/api/placements/applications/${id}/withdraw`,
    {
      method: 'POST',
      body: JSON.stringify({ reason: reason || null }),
    }
  );
  return res.data;
}

export async function createAnnouncement(payload: {
  driveId?: string | null;
  title: string;
  body: string;
  audienceDepartments?: string[];
}): Promise<AnnouncementRecord> {
  if (isPrototypeSession()) return protoApi.createAnnouncement(payload);
  const res = await requestJson<{ data: AnnouncementRecord }>('/api/placements/announcements', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function deleteAnnouncement(id: string): Promise<void> {
  if (isPrototypeSession()) {
    protoApi.deleteAnnouncement(id);
    return;
  }
  await requestJson(`/api/placements/announcements/${id}`, { method: 'DELETE' });
}

export async function getPlacementAnalytics(params?: {
  department?: string;
  batch?: string;
}): Promise<PlacementAnalyticsResponse> {
  if (isPrototypeSession()) return protoApi.getAnalytics(params);
  const qs = new URLSearchParams();
  if (params?.department) qs.set('department', params.department);
  if (params?.batch) qs.set('batch', params.batch);
  const res = await requestJson<{ data: PlacementAnalyticsResponse }>(
    `/api/placements/analytics?${qs.toString()}`
  );
  return res.data;
}

export async function downloadPlacementCsv(
  type: 'applications' | 'companies' | 'drives' | 'departments',
  params?: { driveId?: string; department?: string }
): Promise<void> {
  if (isPrototypeSession()) {
    const analytics = protoApi.getAnalytics({ department: params?.department });
    const rows: string[] = [];
    if (type === 'companies') {
      rows.push('Company,Industry,Drives,Applications,Selected,Rejected');
      analytics.companyStats.forEach((c) =>
        rows.push(`"${c.companyName}","${c.industry}",${c.drivesCount},${c.applications},${c.selected},${c.rejected}`)
      );
    } else if (type === 'drives') {
      rows.push('Drive,Company,Status,Positions,Applications,Selected,SelectionRate%');
      analytics.driveStats.forEach((d) =>
        rows.push(`"${d.title}","${d.companyName}",${d.status},${d.positionsAvailable},${d.applications},${d.selected},${d.selectionRate}`)
      );
    } else if (type === 'departments') {
      rows.push('Department,Students,Placed,PlacementRate%,Applications');
      analytics.departmentStats.forEach((d) =>
        rows.push(`${d.department},${d.totalStudents},${d.placed},${d.placementRate},${d.applications}`)
      );
    } else {
      const apps = protoApi.listApplications({ department: params?.department }).data;
      rows.push('Student,RegNo,Department,Company,Drive,Status');
      apps.forEach((a) =>
        rows.push(`"${a.studentName}",${a.studentRegNo},${a.studentDepartment},"${a.companyName}","${a.driveTitle}",${a.status}`)
      );
    }
    const blob = new Blob([rows.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `placement-${type}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    return;
  }
  const qs = new URLSearchParams({ type });
  if (params?.driveId) qs.set('driveId', params.driveId);
  if (params?.department) qs.set('department', params.department);

  const res = await fetch(`${API_BASE}/api/placements/reports/export?${qs.toString()}`, {
    headers: await authHeaders(false),
  });
  if (!res.ok) {
    throw new Error(`Unable to export CSV report (${res.status}).`);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `placement-${type}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
