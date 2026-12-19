import { supabase } from '../auth/supabase';

export type CompanyTier = 'dream' | 'super_dream' | 'core' | 'standard';
export type CompanyStatus = 'active' | 'inactive' | 'archived' | 'blacklisted';
export type EmploymentType = 'full_time' | 'internship' | 'internship_ppo';
export type WorkMode = 'on_site' | 'hybrid' | 'remote';
export type DriveStatus = 'draft' | 'open' | 'closed' | 'completed' | 'cancelled';
export type ApplicationStage =
  | 'applied'
  | 'under_review'
  | 'shortlisted'
  | 'assessment'
  | 'interview'
  | 'selected'
  | 'rejected'
  | 'withdrawn';
export type InterviewMode = 'online' | 'in_person' | 'phone';
export type InterviewResult = 'scheduled' | 'passed' | 'failed' | 'no_show' | 'rescheduled';
export type OfferStatus = 'pending' | 'accepted' | 'declined' | 'expired' | 'revoked';

export interface AcademicCatalog {
  academicSource: 'institutional_ops' | 'placement_profile';
  departments: Array<{ code: string; name: string }>;
  programs: string[];
  batches: string[];
  graduationYears: number[];
}

export interface CompanyRecord {
  id: string;
  name: string;
  industry: string;
  description: string | null;
  location: string;
  website: string | null;
  tier: CompanyTier;
  packageRangeLpa: string | null;
  contactName: string;
  contactEmail: string;
  contactPhone: string | null;
  status: CompanyStatus;
  notes: string | null;
  driveCount: number;
  openDriveCount: number;
  selectedCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CompanyDetailRecord extends CompanyRecord {
  drives: DriveRecord[];
}

export interface EligibilityRuleRecord {
  minCgpa: number;
  maxActiveBacklogs: number;
  allowedDepartments: string[];
  allowedPrograms: string[];
  allowedBatches: string[];
  allowedGraduationYears: number[];
  allowAlreadyPlaced: boolean;
  additionalRequirements: string | null;
}

export interface EligibilityCheckDetail {
  criterion: string;
  passed: boolean;
  expected: string;
  actual: string;
}

export interface EligibilityEvaluation {
  eligible: boolean;
  reasons: string[];
  details: EligibilityCheckDetail[];
}

export interface DriveRecord {
  id: string;
  companyId: string;
  companyName: string | null;
  title: string;
  roleTitle: string;
  employmentType: EmploymentType;
  workMode: WorkMode;
  jobDescription: string;
  workLocation: string;
  ctcLpa: number;
  stipendMonthly: number | null;
  openingsCount: number;
  applicationOpenAt: string;
  applicationDeadline: string;
  driveDate: string | null;
  status: DriveStatus;
  applicantsCount: number;
  eligibility: EligibilityRuleRecord;
  eligibilityEvaluation?: EligibilityEvaluation;
  createdAt: string;
  updatedAt: string;
}

export interface StudentPlacementProfile {
  userId: string;
  enrollmentId: string | null;
  academicSource: 'institutional_ops' | 'placement_profile';
  hasPlacementProfile: boolean;
  fullName: string;
  rollNumber: string;
  department: string;
  program: string;
  batch: string;
  graduationYear: number;
  cgpa: number;
  activeBacklogs: number;
  academicStanding: 'good' | 'probation';
  skills: string[];
  resumeUrl: string | null;
  linkedinUrl: string | null;
  portfolioUrl: string | null;
  phone: string | null;
  email: string | null;
}

export interface StudentDirectoryEntry {
  userId: string;
  fullName: string;
  hasEnrollment: boolean;
  hasPlacementProfile: boolean;
  rollNumber: string | null;
  department: string | null;
  program: string | null;
  batch: string | null;
  cgpa: number | null;
}

export interface InterviewRecord {
  id: string;
  applicationId: string;
  roundNumber: number;
  roundName: string;
  mode: InterviewMode;
  scheduledAt: string;
  durationMinutes: number;
  locationOrLink: string | null;
  interviewerName: string | null;
  result: InterviewResult | null;
  scheduleStatus?: 'scheduled' | 'rescheduled' | 'completed';
  score: number | null;
  feedback: string | null;
  createdAt: string;
  updatedAt: string;
  driveId?: string | null;
  driveTitle?: string | null;
  roleTitle?: string | null;
  companyName?: string | null;
  studentUserId?: string | null;
  studentName?: string;
  rollNumber?: string | null;
  applicationStage?: ApplicationStage | null;
}

export interface OfferRecord {
  id: string;
  applicationId: string;
  driveId: string;
  companyId: string;
  studentUserId: string;
  studentName?: string;
  rollNumber?: string | null;
  department?: string | null;
  companyName?: string | null;
  driveTitle?: string | null;
  offeredRole: string;
  packageCtcLpa: number;
  joiningDate: string | null;
  offerDeadline: string | null;
  offerReference: string | null;
  status: OfferStatus;
  notes: string | null;
  issuedAt: string;
  respondedAt: string | null;
  updatedAt: string;
}

export interface ApplicationHistoryRecord {
  id: string;
  applicationId: string;
  fromStage: string | null;
  toStage: string;
  note: string | null;
  changedBy: string | null;
  changedByName: string | null;
  createdAt: string;
}

export interface ApplicationRecord {
  id: string;
  driveId: string;
  driveTitle: string | null;
  roleTitle: string | null;
  ctcLpa: number | null;
  companyId: string | null;
  companyName: string | null;
  studentUserId: string;
  studentName: string;
  rollNumber: string | null;
  department: string | null;
  program: string | null;
  batch: string | null;
  cgpa: number | null;
  activeBacklogs: number | null;
  stage: ApplicationStage;
  resumeUrl: string | null;
  coverNote: string | null;
  officerNotes: string | null;
  rejectionReason: string | null;
  appliedAt: string;
  withdrawnAt: string | null;
  updatedAt: string;
  interviews: InterviewRecord[];
  history: ApplicationHistoryRecord[];
  offer: OfferRecord | null;
}

export interface RecentPlacementActivity {
  id: string;
  applicationId: string;
  studentName: string;
  companyName: string | null;
  driveTitle: string | null;
  fromStage: string | null;
  toStage: string;
  note: string | null;
  createdAt: string;
}

export interface PlacementOverviewResponse {
  metrics: {
    totalStudents: number;
    eligibleStudents: number;
    registeredCompanies: number;
    activeDrives: number;
    totalApplications: number;
    underReviewCount: number;
    shortlistedCandidates: number;
    interviewCount: number;
    selectedStudents: number;
    placedStudents: number;
    totalOffers: number;
    acceptedOffersCount: number;
    pendingOffersCount: number;
    declinedOffersCount: number;
    placementPercentage: number;
    averagePackageLpa: number;
    medianPackageLpa: number;
    minPackageLpa: number;
    highestPackageLpa: number;
    shortlistRatePct: number;
    interviewRatePct: number;
    selectionRatePct: number;
    offerAcceptancePct: number;
  };
  upcomingInterviews: InterviewRecord[];
  upcomingDeadlines: DriveRecord[];
  recentActivities: RecentPlacementActivity[];
  activeDrives: DriveRecord[];
  companyReports: Array<{
    companyId: string;
    companyName: string;
    industry: string;
    tier: CompanyTier;
    drivesCount: number;
    applicationsCount: number;
    shortlistedCount: number;
    offersCount: number;
    acceptedOffersCount: number;
    maxPackageLpa: number;
    avgPackageLpa: number;
  }>;
  departmentReports: Array<{
    department: string;
    totalStudents: number;
    eligibleStudents: number;
    applicantsCount: number;
    placedStudents: number;
    placementPercentage: number;
    avgPackageLpa: number;
    highestPackageLpa: number;
  }>;
  batchReports: Array<{
    batch: string;
    totalStudents: number;
    eligibleStudents: number;
    applicantsCount: number;
    placedStudents: number;
    placementPercentage: number;
    avgPackageLpa: number;
    highestPackageLpa: number;
  }>;
  driveReports: Array<{
    driveId: string;
    driveTitle: string;
    companyName: string;
    status: DriveStatus;
    ctcLpa: number;
    openingsCount: number;
    applicationsCount: number;
    shortlistedCount: number;
    interviewCount: number;
    selectedCount: number;
    acceptedOffersCount: number;
  }>;
  packageDistribution: Array<{
    label: string;
    count: number;
  }>;
}

const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:3001';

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

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}/api/placements${path}`, {
    ...init,
    headers: {
      ...(await authHeaders()),
      ...(init?.headers ?? {}),
    },
  });
  const json = (await res.json()) as { data?: T; error?: { message?: string } };
  if (!res.ok) {
    throw new Error(json.error?.message ?? `Request failed (${res.status}).`);
  }
  return json.data as T;
}

function buildReportsQuery(filters?: { department?: string; from?: string; to?: string }): string {
  if (!filters) return '';
  const qs = new URLSearchParams();
  if (filters.department && filters.department !== 'all') qs.set('department', filters.department);
  if (filters.from) qs.set('from', filters.from);
  if (filters.to) qs.set('to', filters.to);
  const str = qs.toString();
  return str ? `?${str}` : '';
}

export const placementsApi = {
  getCatalog: () => requestJson<AcademicCatalog>('/catalog'),

  getOverview: (filters?: { department?: string; from?: string; to?: string }) =>
    requestJson<PlacementOverviewResponse>(`/overview${buildReportsQuery(filters)}`),
  getReports: (filters?: { department?: string; from?: string; to?: string }) =>
    requestJson<PlacementOverviewResponse>(`/reports${buildReportsQuery(filters)}`),

  listCompanies: () => requestJson<CompanyRecord[]>('/companies'),
  getCompanyDetail: (id: string) => requestJson<CompanyDetailRecord>(`/companies/${id}`),
  createCompany: (payload: Record<string, unknown>) =>
    requestJson<CompanyRecord>('/companies', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateCompany: (id: string, payload: Record<string, unknown>) =>
    requestJson<CompanyRecord>(`/companies/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  listDrives: () => requestJson<DriveRecord[]>('/drives'),
  createDrive: (payload: Record<string, unknown>) =>
    requestJson<DriveRecord>('/drives', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateDrive: (id: string, payload: Record<string, unknown>) =>
    requestJson<DriveRecord>(`/drives/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  getEligibilityPool: (driveId: string) =>
    requestJson<Array<{ student: StudentPlacementProfile; evaluation: EligibilityEvaluation }>>(
      `/drives/${driveId}/eligibility-pool`
    ),

  listStudentProfiles: () => requestJson<StudentPlacementProfile[]>('/student-profiles'),
  listStudentDirectory: () => requestJson<StudentDirectoryEntry[]>('/student-directory'),
  upsertStudentProfile: (userId: string, payload: Record<string, unknown>) =>
    requestJson<StudentPlacementProfile>(`/student-profiles/${userId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  updateOwnProfile: (payload: {
    resumeUrl?: string | null;
    skills?: string[];
    linkedinUrl?: string | null;
    portfolioUrl?: string | null;
    phone?: string | null;
  }) =>
    requestJson<StudentPlacementProfile>('/student-profiles/me', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  listApplications: () => requestJson<ApplicationRecord[]>('/applications'),
  applyToDrive: (driveId: string, payload: { resumeUrl?: string; coverNote?: string }) =>
    requestJson(`/drives/${driveId}/apply`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  withdrawApplication: (applicationId: string) =>
    requestJson(`/applications/${applicationId}/withdraw`, {
      method: 'POST',
    }),
  updateApplicationStage: (
    applicationId: string,
    payload: {
      stage: Exclude<ApplicationStage, 'withdrawn'>;
      officerNotes?: string;
      rejectionReason?: string;
    }
  ) =>
    requestJson(`/applications/${applicationId}/stage`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  listInterviews: () => requestJson<InterviewRecord[]>('/interviews'),
  scheduleInterview: (
    applicationId: string,
    payload: {
      roundNumber: number;
      roundName: string;
      mode: InterviewMode;
      scheduledAt: string;
      durationMinutes: number;
      locationOrLink?: string;
      interviewerName?: string;
    }
  ) =>
    requestJson<InterviewRecord>(`/applications/${applicationId}/interviews`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateInterview: (
    interviewId: string,
    payload: {
      roundNumber?: number;
      roundName?: string;
      mode?: InterviewMode;
      scheduledAt?: string;
      durationMinutes?: number;
      locationOrLink?: string | null;
      interviewerName?: string | null;
      result?: InterviewResult;
      score?: number | null;
      feedback?: string | null;
    }
  ) =>
    requestJson<InterviewRecord>(`/interviews/${interviewId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  listOffers: () => requestJson<OfferRecord[]>('/offers'),
  issueOffer: (
    applicationId: string,
    payload: {
      offeredRole: string;
      packageCtcLpa: number;
      joiningDate?: string;
      offerDeadline?: string;
      offerReference?: string;
      notes?: string;
    }
  ) =>
    requestJson<OfferRecord>(`/applications/${applicationId}/offer`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateOfferDetails: (
    offerId: string,
    payload: {
      offeredRole?: string;
      packageCtcLpa?: number;
      joiningDate?: string;
      offerDeadline?: string;
      offerReference?: string;
      notes?: string;
    }
  ) =>
    requestJson<OfferRecord>(`/offers/${offerId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  updateOfferStatus: (offerId: string, status: OfferStatus) =>
    requestJson<OfferRecord>(`/offers/${offerId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
};
