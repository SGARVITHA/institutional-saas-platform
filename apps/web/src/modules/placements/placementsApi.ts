import { isDevPreviewActive } from '../auth/devPreview';
import { supabase } from '../auth/supabase';
import { devPlacementsMock } from './devPlacementsMock';

export type CompanyTier = 'dream' | 'super_dream' | 'core' | 'standard';
export type CompanyStatus = 'active' | 'inactive' | 'blacklisted';
export type EmploymentType = 'full_time' | 'internship' | 'internship_ppo';
export type DriveStatus = 'draft' | 'open' | 'closed' | 'completed' | 'cancelled';
export type ApplicationStage =
  | 'applied'
  | 'shortlisted'
  | 'assessment'
  | 'interview'
  | 'selected'
  | 'rejected'
  | 'withdrawn';
export type InterviewMode = 'online' | 'in_person' | 'phone';
export type InterviewResult = 'scheduled' | 'passed' | 'failed' | 'no_show' | 'rescheduled';
export type OfferStatus = 'pending' | 'accepted' | 'declined' | 'expired' | 'revoked';

export interface CompanyRecord {
  id: string;
  name: string;
  industry: string;
  location: string;
  website: string | null;
  tier: CompanyTier;
  packageRangeLpa: string | null;
  contactName: string;
  contactEmail: string;
  contactPhone: string | null;
  status: CompanyStatus;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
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
  jobDescription: string;
  workLocation: string;
  ctcLpa: number;
  stipendMonthly: number | null;
  openingsCount: number;
  applicationDeadline: string;
  driveDate: string | null;
  status: DriveStatus;
  eligibility: EligibilityRuleRecord;
  eligibilityEvaluation?: EligibilityEvaluation;
  createdAt: string;
  updatedAt: string;
}

export interface StudentPlacementProfile {
  userId: string;
  fullName: string;
  rollNumber: string;
  department: string;
  program: string;
  batch: string;
  graduationYear: number;
  cgpa: number;
  activeBacklogs: number;
  academicStanding: 'good' | 'probation';
  resumeUrl: string | null;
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
  result: InterviewResult;
  score: number | null;
  feedback: string | null;
  createdAt: string;
  updatedAt: string;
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

export interface ApplicationRecord {
  id: string;
  driveId: string;
  driveTitle: string | null;
  roleTitle: string | null;
  ctcLpa: number | null;
  companyName: string | null;
  studentUserId: string;
  studentName: string;
  rollNumber: string | null;
  department: string | null;
  program: string | null;
  cgpa: number | null;
  stage: ApplicationStage;
  resumeUrl: string | null;
  coverNote: string | null;
  officerNotes: string | null;
  appliedAt: string;
  withdrawnAt: string | null;
  updatedAt: string;
  interviews: InterviewRecord[];
  offer: OfferRecord | null;
}

export interface PlacementOverviewResponse {
  metrics: {
    totalStudents: number;
    eligibleStudents: number;
    registeredCompanies: number;
    activeDrives: number;
    totalApplications: number;
    shortlistedCandidates: number;
    selectedStudents: number;
    placedStudents: number;
    placementPercentage: number;
    averagePackageLpa: number;
    medianPackageLpa: number;
    minPackageLpa: number;
    highestPackageLpa: number;
  };
  upcomingInterviews: InterviewRecord[];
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

export const placementsApi = {
  getOverview: () =>
    import.meta.env.DEV && isDevPreviewActive()
      ? devPlacementsMock.getOverview()
      : requestJson<PlacementOverviewResponse>('/overview'),
  getReports: () =>
    import.meta.env.DEV && isDevPreviewActive()
      ? devPlacementsMock.getReports()
      : requestJson<PlacementOverviewResponse>('/reports'),

  listCompanies: () =>
    import.meta.env.DEV && isDevPreviewActive()
      ? devPlacementsMock.listCompanies()
      : requestJson<CompanyRecord[]>('/companies'),
  createCompany: (payload: Partial<CompanyRecord>) =>
    import.meta.env.DEV && isDevPreviewActive()
      ? devPlacementsMock.createCompany(payload)
      : requestJson<CompanyRecord>('/companies', {
          method: 'POST',
          body: JSON.stringify(payload),
        }),
  updateCompany: (id: string, payload: Partial<CompanyRecord>) =>
    import.meta.env.DEV && isDevPreviewActive()
      ? devPlacementsMock.updateCompany(id, payload)
      : requestJson<CompanyRecord>(`/companies/${id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        }),

  listDrives: () =>
    import.meta.env.DEV && isDevPreviewActive()
      ? devPlacementsMock.listDrives()
      : requestJson<DriveRecord[]>('/drives'),
  createDrive: (payload: Record<string, unknown>) =>
    import.meta.env.DEV && isDevPreviewActive()
      ? devPlacementsMock.createDrive(payload)
      : requestJson<DriveRecord>('/drives', {
          method: 'POST',
          body: JSON.stringify(payload),
        }),
  updateDrive: (id: string, payload: Record<string, unknown>) =>
    import.meta.env.DEV && isDevPreviewActive()
      ? devPlacementsMock.updateDrive(id, payload)
      : requestJson<DriveRecord>(`/drives/${id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        }),
  getEligibilityPool: (driveId: string) =>
    import.meta.env.DEV && isDevPreviewActive()
      ? devPlacementsMock.getEligibilityPool(driveId)
      : requestJson<Array<{ student: StudentPlacementProfile; evaluation: EligibilityEvaluation }>>(
          `/drives/${driveId}/eligibility-pool`
        ),

  listStudentProfiles: () =>
    import.meta.env.DEV && isDevPreviewActive()
      ? devPlacementsMock.listStudentProfiles()
      : requestJson<StudentPlacementProfile[]>('/student-profiles'),
  listStudentDirectory: () =>
    import.meta.env.DEV && isDevPreviewActive()
      ? devPlacementsMock.listStudentDirectory()
      : requestJson<Array<{ userId: string; fullName: string }>>('/student-directory'),
  upsertStudentProfile: (userId: string, payload: Omit<StudentPlacementProfile, 'userId' | 'fullName'>) =>
    import.meta.env.DEV && isDevPreviewActive()
      ? devPlacementsMock.upsertStudentProfile(userId, payload)
      : requestJson<StudentPlacementProfile>(`/student-profiles/${userId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        }),
  updateOwnResume: (resumeUrl: string) =>
    import.meta.env.DEV && isDevPreviewActive()
      ? devPlacementsMock.updateOwnResume(resumeUrl)
      : requestJson<StudentPlacementProfile>('/student-profiles/me/resume', {
          method: 'PATCH',
          body: JSON.stringify({ resumeUrl }),
        }),

  listApplications: () =>
    import.meta.env.DEV && isDevPreviewActive()
      ? devPlacementsMock.listApplications()
      : requestJson<ApplicationRecord[]>('/applications'),
  applyToDrive: (driveId: string, payload: { resumeUrl?: string; coverNote?: string }) =>
    import.meta.env.DEV && isDevPreviewActive()
      ? devPlacementsMock.applyToDrive(driveId, payload)
      : requestJson('/drives/' + driveId + '/apply', {
          method: 'POST',
          body: JSON.stringify(payload),
        }),
  withdrawApplication: (applicationId: string) =>
    import.meta.env.DEV && isDevPreviewActive()
      ? devPlacementsMock.withdrawApplication(applicationId)
      : requestJson(`/applications/${applicationId}/withdraw`, {
          method: 'POST',
        }),
  updateApplicationStage: (
    applicationId: string,
    payload: { stage: Exclude<ApplicationStage, 'withdrawn'>; officerNotes?: string }
  ) =>
    import.meta.env.DEV && isDevPreviewActive()
      ? devPlacementsMock.updateApplicationStage(applicationId, payload)
      : requestJson(`/applications/${applicationId}/stage`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        }),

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
    import.meta.env.DEV && isDevPreviewActive()
      ? devPlacementsMock.scheduleInterview(applicationId, payload)
      : requestJson<InterviewRecord>(`/applications/${applicationId}/interviews`, {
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
    import.meta.env.DEV && isDevPreviewActive()
      ? devPlacementsMock.updateInterview(interviewId, payload)
      : requestJson<InterviewRecord>(`/interviews/${interviewId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        }),

  listOffers: () =>
    import.meta.env.DEV && isDevPreviewActive()
      ? devPlacementsMock.listOffers()
      : requestJson<OfferRecord[]>('/offers'),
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
    import.meta.env.DEV && isDevPreviewActive()
      ? devPlacementsMock.issueOffer(applicationId, payload)
      : requestJson<OfferRecord>(`/applications/${applicationId}/offer`, {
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
    import.meta.env.DEV && isDevPreviewActive()
      ? devPlacementsMock.updateOfferDetails(offerId, payload)
      : requestJson<OfferRecord>(`/offers/${offerId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        }),
  updateOfferStatus: (offerId: string, status: OfferStatus) =>
    import.meta.env.DEV && isDevPreviewActive()
      ? devPlacementsMock.updateOfferStatus(offerId, status)
      : requestJson<OfferRecord>(`/offers/${offerId}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ status }),
        }),
};
