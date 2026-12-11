import { getDevPreviewRole } from '../auth/devPreview';
import type {
  ApplicationRecord,
  ApplicationStage,
  CompanyRecord,
  DriveRecord,
  EligibilityEvaluation,
  InterviewMode,
  InterviewRecord,
  InterviewResult,
  OfferRecord,
  OfferStatus,
  PlacementOverviewResponse,
  StudentPlacementProfile,
} from './placementsApi';

const STORAGE_KEY = 'campusops_dev_placements_store_v1';
const DEV_STUDENT_ID = '11111111-bbbb-4bbb-8bbb-111111111111';

interface MockStoreState {
  companies: CompanyRecord[];
  drives: DriveRecord[];
  studentProfiles: StudentPlacementProfile[];
  applications: ApplicationRecord[];
}

function makeInitialState(): MockStoreState {
  const now = new Date().toISOString();
  const in10Days = new Date(Date.now() + 10 * 86400000).toISOString();
  const in18Days = new Date(Date.now() + 18 * 86400000).toISOString();
  const in2Days = new Date(Date.now() + 2 * 86400000).toISOString();

  const companies: CompanyRecord[] = [
    {
      id: 'comp-dev-1',
      name: 'CloudScale Systems',
      industry: 'Cloud SaaS',
      location: 'Bengaluru',
      website: 'https://cloudscale.example.test',
      tier: 'super_dream',
      packageRangeLpa: '18.0 - 22.0 LPA',
      contactName: 'Priya Menon',
      contactEmail: 'campus@cloudscale.example.test',
      contactPhone: '+91 98450 11223',
      status: 'active',
      notes: 'Synthetic dev preview company.',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'comp-dev-2',
      name: 'FinPulse Analytics',
      industry: 'FinTech',
      location: 'Chennai',
      website: 'https://finpulse.example.test',
      tier: 'dream',
      packageRangeLpa: '12.0 - 15.0 LPA',
      contactName: 'Arjun Deshmukh',
      contactEmail: 'talent@finpulse.example.test',
      contactPhone: '+91 98801 44556',
      status: 'active',
      notes: 'Data engineering & analytics track.',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'comp-dev-3',
      name: 'VoltGrid Automation',
      industry: 'Industrial IoT',
      location: 'Pune',
      website: null,
      tier: 'core',
      packageRangeLpa: '8.5 - 10.5 LPA',
      contactName: 'Neha Joshi',
      contactEmail: 'hr@voltgrid.example.test',
      contactPhone: null,
      status: 'active',
      notes: 'Core ECE & Mechanical track.',
      createdAt: now,
      updatedAt: now,
    },
  ];

  const drives: DriveRecord[] = [
    {
      id: 'drv-dev-1',
      companyId: 'comp-dev-1',
      companyName: 'CloudScale Systems',
      title: 'CloudScale 2027 Campus Drive — Platform SDE',
      roleTitle: 'Software Development Engineer I',
      employmentType: 'full_time',
      jobDescription: 'Build multi-tenant cloud services and APIs in TypeScript and Go.',
      workLocation: 'Bengaluru',
      ctcLpa: 20.5,
      stipendMonthly: null,
      openingsCount: 6,
      applicationDeadline: in10Days,
      driveDate: in18Days,
      status: 'open',
      eligibility: {
        minCgpa: 8.0,
        maxActiveBacklogs: 0,
        allowedDepartments: ['CSE', 'IT'],
        allowedPrograms: ['B.Tech'],
        allowedBatches: ['2027'],
        allowedGraduationYears: [2027],
        allowAlreadyPlaced: false,
        additionalRequirements: 'Strong DSA fundamentals.',
      },
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'drv-dev-2',
      companyId: 'comp-dev-2',
      companyName: 'FinPulse Analytics',
      title: 'FinPulse Data Engineering Internship + PPO',
      roleTitle: 'Associate Data Engineer',
      employmentType: 'internship_ppo',
      jobDescription: 'Design ETL workflows and analytics pipelines.',
      workLocation: 'Chennai',
      ctcLpa: 13.5,
      stipendMonthly: 45000,
      openingsCount: 8,
      applicationDeadline: in10Days,
      driveDate: in18Days,
      status: 'open',
      eligibility: {
        minCgpa: 7.5,
        maxActiveBacklogs: 0,
        allowedDepartments: ['CSE', 'IT', 'ECE'],
        allowedPrograms: ['B.Tech'],
        allowedBatches: ['2027'],
        allowedGraduationYears: [2027],
        allowAlreadyPlaced: false,
        additionalRequirements: null,
      },
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'drv-dev-3',
      companyId: 'comp-dev-3',
      companyName: 'VoltGrid Automation',
      title: 'VoltGrid Core Embedded Hiring',
      roleTitle: 'Embedded Systems Engineer',
      employmentType: 'full_time',
      jobDescription: 'Firmware and industrial telemetry development.',
      workLocation: 'Pune',
      ctcLpa: 9.5,
      stipendMonthly: null,
      openingsCount: 5,
      applicationDeadline: in10Days,
      driveDate: in18Days,
      status: 'open',
      eligibility: {
        minCgpa: 7.0,
        maxActiveBacklogs: 0,
        allowedDepartments: ['ECE', 'MECH'],
        allowedPrograms: ['B.Tech'],
        allowedBatches: ['2027'],
        allowedGraduationYears: [2027],
        allowAlreadyPlaced: true,
        additionalRequirements: null,
      },
      createdAt: now,
      updatedAt: now,
    },
  ];

  const studentProfiles: StudentPlacementProfile[] = [
    {
      userId: DEV_STUDENT_ID,
      fullName: 'Aarav Demo',
      rollNumber: 'RMK27CSE001',
      department: 'CSE',
      program: 'B.Tech',
      batch: '2027',
      graduationYear: 2027,
      cgpa: 8.85,
      activeBacklogs: 0,
      academicStanding: 'good',
      resumeUrl: 'https://example.test/resumes/rmk27cse001.pdf',
    },
    {
      userId: '11111111-cccc-4ccc-8ccc-111111111111',
      fullName: 'Divya Demo',
      rollNumber: 'RMK27IT014',
      department: 'IT',
      program: 'B.Tech',
      batch: '2027',
      graduationYear: 2027,
      cgpa: 9.15,
      activeBacklogs: 0,
      academicStanding: 'good',
      resumeUrl: 'https://example.test/resumes/rmk27it014.pdf',
    },
    {
      userId: '11111111-dddd-4ddd-8ddd-111111111111',
      fullName: 'Karthik Demo',
      rollNumber: 'RMK27ECE022',
      department: 'ECE',
      program: 'B.Tech',
      batch: '2027',
      graduationYear: 2027,
      cgpa: 7.8,
      activeBacklogs: 0,
      academicStanding: 'good',
      resumeUrl: null,
    },
    {
      userId: '11111111-eeee-4eee-8eee-111111111111',
      fullName: 'Rohan Demo',
      rollNumber: 'RMK27MECH009',
      department: 'MECH',
      program: 'B.Tech',
      batch: '2027',
      graduationYear: 2027,
      cgpa: 6.75,
      activeBacklogs: 1,
      academicStanding: 'good',
      resumeUrl: null,
    },
  ];

  const applications: ApplicationRecord[] = [
    {
      id: 'app-dev-1',
      driveId: 'drv-dev-2',
      driveTitle: 'FinPulse Data Engineering Internship + PPO',
      roleTitle: 'Associate Data Engineer',
      ctcLpa: 13.5,
      companyName: 'FinPulse Analytics',
      studentUserId: DEV_STUDENT_ID,
      studentName: 'Aarav Demo',
      rollNumber: 'RMK27CSE001',
      department: 'CSE',
      program: 'B.Tech',
      cgpa: 8.85,
      stage: 'interview',
      resumeUrl: 'https://example.test/resumes/rmk27cse001.pdf',
      coverNote: 'Built real-time SQL analytics dashboards.',
      officerNotes: 'Shortlisted for round 1.',
      appliedAt: now,
      withdrawnAt: null,
      updatedAt: now,
      interviews: [
        {
          id: 'int-dev-1',
          applicationId: 'app-dev-1',
          roundNumber: 1,
          roundName: 'Technical SQL & Python Round',
          mode: 'online',
          scheduledAt: in2Days,
          durationMinutes: 45,
          locationOrLink: 'https://meet.example.test/finpulse-r1',
          interviewerName: 'Arjun Deshmukh',
          result: 'scheduled',
          score: null,
          feedback: null,
          createdAt: now,
          updatedAt: now,
        },
      ],
      offer: null,
    },
    {
      id: 'app-dev-2',
      driveId: 'drv-dev-1',
      driveTitle: 'CloudScale 2027 Campus Drive — Platform SDE',
      roleTitle: 'Software Development Engineer I',
      ctcLpa: 20.5,
      companyName: 'CloudScale Systems',
      studentUserId: '11111111-cccc-4ccc-8ccc-111111111111',
      studentName: 'Divya Demo',
      rollNumber: 'RMK27IT014',
      department: 'IT',
      program: 'B.Tech',
      cgpa: 9.15,
      stage: 'selected',
      resumeUrl: 'https://example.test/resumes/rmk27it014.pdf',
      coverNote: null,
      officerNotes: 'Top score in systems round.',
      appliedAt: now,
      withdrawnAt: null,
      updatedAt: now,
      interviews: [
        {
          id: 'int-dev-2',
          applicationId: 'app-dev-2',
          roundNumber: 1,
          roundName: 'Systems & Architecture Round',
          mode: 'online',
          scheduledAt: now,
          durationMinutes: 60,
          locationOrLink: 'https://meet.example.test/cloudscale-r1',
          interviewerName: 'Priya Menon',
          result: 'passed',
          score: 94,
          feedback: 'Strong distributed systems knowledge.',
          createdAt: now,
          updatedAt: now,
        },
      ],
      offer: {
        id: 'off-dev-1',
        applicationId: 'app-dev-2',
        driveId: 'drv-dev-1',
        companyId: 'comp-dev-1',
        studentUserId: '11111111-cccc-4ccc-8ccc-111111111111',
        studentName: 'Divya Demo',
        rollNumber: 'RMK27IT014',
        department: 'IT',
        companyName: 'CloudScale Systems',
        driveTitle: 'CloudScale 2027 Campus Drive — Platform SDE',
        offeredRole: 'Software Development Engineer I',
        packageCtcLpa: 20.5,
        joiningDate: '2027-07-01',
        offerDeadline: '2026-12-25',
        offerReference: 'CS-2027-014',
        status: 'accepted',
        notes: 'Synthetic dev preview offer.',
        issuedAt: now,
        respondedAt: now,
        updatedAt: now,
      },
    },
  ];

  return { companies, drives, studentProfiles, applications };
}

let memoryStoreFallback: MockStoreState | null = null;

function readStore(): MockStoreState {
  if (typeof window === 'undefined') {
    if (!memoryStoreFallback) {
      memoryStoreFallback = makeInitialState();
    }
    return structuredClone(memoryStoreFallback);
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const init = makeInitialState();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(init));
      return init;
    }
    return JSON.parse(raw) as MockStoreState;
  } catch {
    return makeInitialState();
  }
}

function writeStore(state: MockStoreState): void {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } else {
    memoryStoreFallback = structuredClone(state);
  }
}

function evaluate(
  student: StudentPlacementProfile,
  rule: DriveRecord['eligibility'],
  isPlaced: boolean
): EligibilityEvaluation {
  const details: EligibilityEvaluation['details'] = [
    {
      criterion: 'Minimum CGPA',
      passed: student.cgpa >= rule.minCgpa,
      expected: `>= ${rule.minCgpa.toFixed(2)}`,
      actual: student.cgpa.toFixed(2),
    },
    {
      criterion: 'Active Backlogs',
      passed: student.activeBacklogs <= rule.maxActiveBacklogs,
      expected: `<= ${rule.maxActiveBacklogs}`,
      actual: String(student.activeBacklogs),
    },
  ];
  if (rule.allowedDepartments.length > 0) {
    details.push({
      criterion: 'Department',
      passed: rule.allowedDepartments.includes(student.department),
      expected: rule.allowedDepartments.join(', '),
      actual: student.department,
    });
  }
  if (rule.allowedPrograms.length > 0) {
    details.push({
      criterion: 'Program',
      passed: rule.allowedPrograms.includes(student.program),
      expected: rule.allowedPrograms.join(', '),
      actual: student.program,
    });
  }
  if (rule.allowedBatches.length > 0) {
    details.push({
      criterion: 'Batch',
      passed: rule.allowedBatches.includes(student.batch),
      expected: rule.allowedBatches.join(', '),
      actual: student.batch,
    });
  }
  details.push({
    criterion: 'Academic Standing',
    passed: student.academicStanding === 'good',
    expected: 'Good Standing',
    actual: student.academicStanding === 'good' ? 'Good Standing' : 'Probation',
  });
  if (!rule.allowAlreadyPlaced) {
    details.push({
      criterion: 'Placement Policy',
      passed: !isPlaced,
      expected: 'Not yet placed',
      actual: isPlaced ? 'Already placed' : 'Unplaced',
    });
  }

  const failed = details.filter((d) => !d.passed);
  return {
    eligible: failed.length === 0,
    reasons: failed.map((d) => `${d.criterion}: expected ${d.expected}, got ${d.actual}`),
    details,
  };
}

function computeOverview(state: MockStoreState): PlacementOverviewResponse {
  const openDrives = state.drives.filter((d) => d.status === 'open');
  const activeApps = state.applications.filter((a) => a.stage !== 'withdrawn');
  const offers = state.applications.map((a) => a.offer).filter((o): o is OfferRecord => Boolean(o));
  const acceptedOffers = offers.filter((o) => o.status === 'accepted');
  const placedIds = new Set(acceptedOffers.map((o) => o.studentUserId));

  let eligibleStudents = 0;
  for (const sp of state.studentProfiles) {
    const placed = placedIds.has(sp.userId);
    if (openDrives.some((d) => evaluate(sp, d.eligibility, placed).eligible)) {
      eligibleStudents += 1;
    }
  }

  const shortlistedStages = new Set(['shortlisted', 'assessment', 'interview', 'selected']);
  const shortlistedCandidates = activeApps.filter((a) => shortlistedStages.has(a.stage)).length;
  const selectedIds = new Set(activeApps.filter((a) => a.stage === 'selected').map((a) => a.studentUserId));
  const packages = acceptedOffers.map((o) => o.packageCtcLpa).sort((a, b) => a - b);
  const avgPkg = packages.length > 0 ? packages.reduce((s, p) => s + p, 0) / packages.length : 0;
  const maxPkg = packages.length > 0 ? packages[packages.length - 1] : 0;
  const minPkg = packages.length > 0 ? packages[0] : 0;
  const medianPkg =
    packages.length === 0
      ? 0
      : packages.length % 2 === 1
        ? packages[(packages.length - 1) / 2]
        : (packages[packages.length / 2 - 1] + packages[packages.length / 2]) / 2;
  const placementPct =
    state.studentProfiles.length > 0
      ? Number(((placedIds.size / state.studentProfiles.length) * 100).toFixed(1))
      : 0;

  const upcomingInterviews = state.applications
    .flatMap((a) => a.interviews)
    .filter((iv) => iv.result === 'scheduled');

  const companyReports = state.companies.map((c) => {
    const cDrives = state.drives.filter((d) => d.companyId === c.id);
    const dIds = new Set(cDrives.map((d) => d.id));
    const cApps = activeApps.filter((a) => dIds.has(a.driveId));
    const cOffers = offers.filter((o) => o.companyId === c.id);
    const cAccepted = cOffers.filter((o) => o.status === 'accepted');
    const cPkgs = cOffers.filter((o) => o.status !== 'revoked').map((o) => o.packageCtcLpa);
    return {
      companyId: c.id,
      companyName: c.name,
      industry: c.industry,
      tier: c.tier,
      drivesCount: cDrives.length,
      applicationsCount: cApps.length,
      shortlistedCount: cApps.filter((a) => shortlistedStages.has(a.stage)).length,
      offersCount: cOffers.length,
      acceptedOffersCount: cAccepted.length,
      maxPackageLpa: cPkgs.length > 0 ? Math.max(...cPkgs) : 0,
      avgPackageLpa:
        cPkgs.length > 0 ? Number((cPkgs.reduce((s, p) => s + p, 0) / cPkgs.length).toFixed(2)) : 0,
    };
  });

  const depts = Array.from(new Set(state.studentProfiles.map((p) => p.department))).sort();
  const departmentReports = depts.map((dept) => {
    const dProfs = state.studentProfiles.filter((p) => p.department === dept);
    const dIds = new Set(dProfs.map((p) => p.userId));
    const dEligible = dProfs.filter((p) =>
      openDrives.some((d) => evaluate(p, d.eligibility, placedIds.has(p.userId)).eligible)
    ).length;
    const dApps = new Set(activeApps.filter((a) => dIds.has(a.studentUserId)).map((a) => a.studentUserId));
    const dAcc = acceptedOffers.filter((o) => dIds.has(o.studentUserId));
    const dPlaced = new Set(dAcc.map((o) => o.studentUserId));
    const dPkgs = dAcc.map((o) => o.packageCtcLpa);
    return {
      department: dept,
      totalStudents: dProfs.length,
      eligibleStudents: dEligible,
      applicantsCount: dApps.size,
      placedStudents: dPlaced.size,
      placementPercentage:
        dProfs.length > 0 ? Number(((dPlaced.size / dProfs.length) * 100).toFixed(1)) : 0,
      avgPackageLpa:
        dPkgs.length > 0 ? Number((dPkgs.reduce((s, p) => s + p, 0) / dPkgs.length).toFixed(2)) : 0,
      highestPackageLpa: dPkgs.length > 0 ? Math.max(...dPkgs) : 0,
    };
  });

  const driveReports = state.drives.map((d) => {
    const dApps = activeApps.filter((a) => a.driveId === d.id);
    const dOffers = offers.filter((o) => o.driveId === d.id);
    return {
      driveId: d.id,
      driveTitle: d.title,
      companyName: d.companyName ?? 'Company',
      status: d.status,
      ctcLpa: d.ctcLpa,
      openingsCount: d.openingsCount,
      applicationsCount: dApps.length,
      shortlistedCount: dApps.filter((a) => shortlistedStages.has(a.stage)).length,
      interviewCount: dApps.filter((a) => ['interview', 'selected'].includes(a.stage)).length,
      selectedCount: dApps.filter((a) => a.stage === 'selected').length,
      acceptedOffersCount: dOffers.filter((o) => o.status === 'accepted').length,
    };
  });

  return {
    metrics: {
      totalStudents: state.studentProfiles.length,
      eligibleStudents,
      registeredCompanies: state.companies.filter((c) => c.status !== 'blacklisted').length,
      activeDrives: openDrives.length,
      totalApplications: activeApps.length,
      shortlistedCandidates,
      selectedStudents: selectedIds.size,
      placedStudents: placedIds.size,
      placementPercentage: placementPct,
      averagePackageLpa: Number(avgPkg.toFixed(2)),
      medianPackageLpa: Number(medianPkg.toFixed(2)),
      minPackageLpa: Number(minPkg.toFixed(2)),
      highestPackageLpa: Number(maxPkg.toFixed(2)),
    },
    upcomingInterviews,
    companyReports,
    departmentReports,
    driveReports,
  };
}

export function resetDevPlacementsStore(): void {
  memoryStoreFallback = null;
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(STORAGE_KEY);
  }
}

export const devPlacementsMock = {
  getOverview: async () => computeOverview(readStore()),
  getReports: async () => computeOverview(readStore()),
  listCompanies: async () => readStore().companies,
  createCompany: async (payload: Partial<CompanyRecord>) => {
    const state = readStore();
    const now = new Date().toISOString();
    const created: CompanyRecord = {
      id: `comp-dev-${Date.now()}`,
      name: payload.name ?? 'New Company',
      industry: payload.industry ?? 'Technology',
      location: payload.location ?? 'Chennai',
      website: payload.website ?? null,
      tier: payload.tier ?? 'standard',
      packageRangeLpa: payload.packageRangeLpa ?? null,
      contactName: payload.contactName ?? 'Recruiter',
      contactEmail: payload.contactEmail ?? 'hr@company.test',
      contactPhone: payload.contactPhone ?? null,
      status: payload.status ?? 'active',
      notes: payload.notes ?? null,
      createdAt: now,
      updatedAt: now,
    };
    state.companies = [created, ...state.companies];
    writeStore(state);
    return created;
  },
  updateCompany: async (id: string, payload: Partial<CompanyRecord>) => {
    const state = readStore();
    const idx = state.companies.findIndex((c) => c.id === id);
    if (idx < 0) throw new Error('Company not found.');
    const updated = { ...state.companies[idx], ...payload, updatedAt: new Date().toISOString() };
    state.companies[idx] = updated;
    writeStore(state);
    return updated;
  },
  listDrives: async () => {
    const state = readStore();
    const role = getDevPreviewRole();
    const stu = state.studentProfiles.find((p) => p.userId === DEV_STUDENT_ID);
    const placed = state.applications.some(
      (a) => a.studentUserId === DEV_STUDENT_ID && a.offer?.status === 'accepted'
    );
    return state.drives.map((d) => ({
      ...d,
      eligibilityEvaluation:
        role === 'student' && stu ? evaluate(stu, d.eligibility, placed) : undefined,
    }));
  },
  createDrive: async (payload: Record<string, unknown>) => {
    const state = readStore();
    const now = new Date().toISOString();
    const company = state.companies.find((c) => c.id === payload.companyId);
    const created: DriveRecord = {
      id: `drv-dev-${Date.now()}`,
      companyId: String(payload.companyId),
      companyName: company?.name ?? null,
      title: String(payload.title),
      roleTitle: String(payload.roleTitle),
      employmentType: (payload.employmentType as DriveRecord['employmentType']) ?? 'full_time',
      jobDescription: String(payload.jobDescription ?? ''),
      workLocation: String(payload.workLocation ?? ''),
      ctcLpa: Number(payload.ctcLpa ?? 0),
      stipendMonthly: payload.stipendMonthly ? Number(payload.stipendMonthly) : null,
      openingsCount: Number(payload.openingsCount ?? 1),
      applicationDeadline: String(payload.applicationDeadline),
      driveDate: payload.driveDate ? String(payload.driveDate) : null,
      status: (payload.status as DriveRecord['status']) ?? 'open',
      eligibility: payload.eligibility as DriveRecord['eligibility'],
      createdAt: now,
      updatedAt: now,
    };
    state.drives = [created, ...state.drives];
    writeStore(state);
    return created;
  },
  updateDrive: async (id: string, payload: Record<string, unknown>) => {
    const state = readStore();
    const idx = state.drives.findIndex((d) => d.id === id);
    if (idx < 0) throw new Error('Drive not found.');
    const company = state.companies.find((c) => c.id === (payload.companyId ?? state.drives[idx].companyId));
    const updated: DriveRecord = {
      ...state.drives[idx],
      ...payload,
      companyName: company?.name ?? state.drives[idx].companyName,
      updatedAt: new Date().toISOString(),
    };
    state.drives[idx] = updated;
    writeStore(state);
    return updated;
  },
  getEligibilityPool: async (driveId: string) => {
    const state = readStore();
    const drive = state.drives.find((d) => d.id === driveId);
    if (!drive) throw new Error('Drive not found.');
    const placedIds = new Set(
      state.applications
        .filter((a) => a.offer?.status === 'accepted')
        .map((a) => a.studentUserId)
    );
    return state.studentProfiles.map((student) => ({
      student,
      evaluation: evaluate(student, drive.eligibility, placedIds.has(student.userId)),
    }));
  },
  listStudentProfiles: async () => {
    const state = readStore();
    if (getDevPreviewRole() === 'student') {
      return state.studentProfiles.filter((p) => p.userId === DEV_STUDENT_ID);
    }
    return state.studentProfiles;
  },
  listStudentDirectory: async () =>
    readStore().studentProfiles.map((p) => ({ userId: p.userId, fullName: p.fullName })),
  upsertStudentProfile: async (
    userId: string,
    payload: Omit<StudentPlacementProfile, 'userId' | 'fullName'>
  ) => {
    const state = readStore();
    const idx = state.studentProfiles.findIndex((p) => p.userId === userId);
    const fullName = idx >= 0 ? state.studentProfiles[idx].fullName : 'Demo Student';
    const next: StudentPlacementProfile = { userId, fullName, ...payload };
    if (idx >= 0) state.studentProfiles[idx] = next;
    else state.studentProfiles.push(next);
    writeStore(state);
    return next;
  },
  updateOwnResume: async (resumeUrl: string) => {
    const state = readStore();
    const idx = state.studentProfiles.findIndex((p) => p.userId === DEV_STUDENT_ID);
    if (idx < 0) throw new Error('Student profile not found.');
    state.studentProfiles[idx] = { ...state.studentProfiles[idx], resumeUrl: resumeUrl || null };
    writeStore(state);
    return state.studentProfiles[idx];
  },
  listApplications: async () => {
    const state = readStore();
    if (getDevPreviewRole() === 'student') {
      return state.applications.filter((a) => a.studentUserId === DEV_STUDENT_ID);
    }
    return state.applications;
  },
  applyToDrive: async (driveId: string, payload: { resumeUrl?: string; coverNote?: string }) => {
    const state = readStore();
    const drive = state.drives.find((d) => d.id === driveId);
    const stu = state.studentProfiles.find((p) => p.userId === DEV_STUDENT_ID);
    if (!drive || !stu) throw new Error('Drive or student profile not found.');
    const existing = state.applications.find(
      (a) => a.driveId === driveId && a.studentUserId === DEV_STUDENT_ID && a.stage !== 'withdrawn'
    );
    if (existing) throw new Error('You have already applied to this drive.');
    const placed = state.applications.some(
      (a) => a.studentUserId === DEV_STUDENT_ID && a.offer?.status === 'accepted'
    );
    const ev = evaluate(stu, drive.eligibility, placed);
    if (!ev.eligible) throw new Error(ev.reasons[0] ?? 'Eligibility criteria not met.');
    const now = new Date().toISOString();
    const created: ApplicationRecord = {
      id: `app-dev-${Date.now()}`,
      driveId,
      driveTitle: drive.title,
      roleTitle: drive.roleTitle,
      ctcLpa: drive.ctcLpa,
      companyName: drive.companyName,
      studentUserId: stu.userId,
      studentName: stu.fullName,
      rollNumber: stu.rollNumber,
      department: stu.department,
      program: stu.program,
      cgpa: stu.cgpa,
      stage: 'applied',
      resumeUrl: payload.resumeUrl ?? stu.resumeUrl,
      coverNote: payload.coverNote ?? null,
      officerNotes: null,
      appliedAt: now,
      withdrawnAt: null,
      updatedAt: now,
      interviews: [],
      offer: null,
    };
    state.applications = [created, ...state.applications];
    writeStore(state);
    return created;
  },
  withdrawApplication: async (applicationId: string) => {
    const state = readStore();
    const idx = state.applications.findIndex((a) => a.id === applicationId);
    if (idx < 0) throw new Error('Application not found.');
    const now = new Date().toISOString();
    state.applications[idx] = {
      ...state.applications[idx],
      stage: 'withdrawn',
      withdrawnAt: now,
      updatedAt: now,
    };
    writeStore(state);
    return state.applications[idx];
  },
  updateApplicationStage: async (
    applicationId: string,
    payload: { stage: Exclude<ApplicationStage, 'withdrawn'>; officerNotes?: string }
  ) => {
    const state = readStore();
    const idx = state.applications.findIndex((a) => a.id === applicationId);
    if (idx < 0) throw new Error('Application not found.');
    state.applications[idx] = {
      ...state.applications[idx],
      stage: payload.stage,
      officerNotes: payload.officerNotes ?? state.applications[idx].officerNotes,
      updatedAt: new Date().toISOString(),
    };
    writeStore(state);
    return state.applications[idx];
  },
  scheduleInterview: async (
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
  ) => {
    const state = readStore();
    const idx = state.applications.findIndex((a) => a.id === applicationId);
    if (idx < 0) throw new Error('Application not found.');
    const now = new Date().toISOString();
    const iv: InterviewRecord = {
      id: `int-dev-${Date.now()}`,
      applicationId,
      roundNumber: payload.roundNumber,
      roundName: payload.roundName,
      mode: payload.mode,
      scheduledAt: payload.scheduledAt,
      durationMinutes: payload.durationMinutes,
      locationOrLink: payload.locationOrLink ?? null,
      interviewerName: payload.interviewerName ?? null,
      result: 'scheduled',
      score: null,
      feedback: null,
      createdAt: now,
      updatedAt: now,
    };
    state.applications[idx].interviews.push(iv);
    if (['applied', 'shortlisted', 'assessment'].includes(state.applications[idx].stage)) {
      state.applications[idx].stage = 'interview';
    }
    writeStore(state);
    return iv;
  },
  updateInterview: async (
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
  ) => {
    const state = readStore();
    for (const app of state.applications) {
      const ivIdx = app.interviews.findIndex((i) => i.id === interviewId);
      if (ivIdx >= 0) {
        const current = app.interviews[ivIdx];
        const updated = {
          ...current,
          roundNumber: payload.roundNumber ?? current.roundNumber,
          roundName: payload.roundName ?? current.roundName,
          mode: payload.mode ?? current.mode,
          scheduledAt: payload.scheduledAt ?? current.scheduledAt,
          durationMinutes: payload.durationMinutes ?? current.durationMinutes,
          locationOrLink:
            payload.locationOrLink !== undefined ? payload.locationOrLink : current.locationOrLink,
          interviewerName:
            payload.interviewerName !== undefined
              ? payload.interviewerName
              : current.interviewerName,
          result: payload.result ?? current.result,
          score: payload.score !== undefined ? payload.score : current.score,
          feedback: payload.feedback !== undefined ? payload.feedback : current.feedback,
          updatedAt: new Date().toISOString(),
        };
        app.interviews[ivIdx] = updated;
        writeStore(state);
        return updated;
      }
    }
    throw new Error('Interview not found.');
  },
  listOffers: async () => {
    const state = readStore();
    const role = getDevPreviewRole();
    return state.applications
      .map((a) => a.offer)
      .filter((o): o is OfferRecord => Boolean(o))
      .filter((o) => role !== 'student' || o.studentUserId === DEV_STUDENT_ID);
  },
  issueOffer: async (
    applicationId: string,
    payload: {
      offeredRole: string;
      packageCtcLpa: number;
      joiningDate?: string;
      offerDeadline?: string;
      offerReference?: string;
      notes?: string;
    }
  ) => {
    const state = readStore();
    const app = state.applications.find((a) => a.id === applicationId);
    if (!app) throw new Error('Application not found.');
    const drive = state.drives.find((d) => d.id === app.driveId);
    if (!drive) throw new Error('Drive not found.');
    const now = new Date().toISOString();
    const offer: OfferRecord = {
      id: `off-dev-${Date.now()}`,
      applicationId,
      driveId: app.driveId,
      companyId: drive.companyId,
      studentUserId: app.studentUserId,
      studentName: app.studentName,
      rollNumber: app.rollNumber,
      department: app.department,
      companyName: app.companyName,
      driveTitle: app.driveTitle,
      offeredRole: payload.offeredRole,
      packageCtcLpa: payload.packageCtcLpa,
      joiningDate: payload.joiningDate ?? null,
      offerDeadline: payload.offerDeadline ?? null,
      offerReference: payload.offerReference ?? null,
      status: 'pending',
      notes: payload.notes ?? null,
      issuedAt: now,
      respondedAt: null,
      updatedAt: now,
    };
    app.offer = offer;
    app.stage = 'selected';
    writeStore(state);
    return offer;
  },
  updateOfferDetails: async (
    offerId: string,
    payload: {
      offeredRole?: string;
      packageCtcLpa?: number;
      joiningDate?: string;
      offerDeadline?: string;
      offerReference?: string;
      notes?: string;
    }
  ) => {
    const state = readStore();
    for (const app of state.applications) {
      if (app.offer?.id === offerId) {
        app.offer = {
          ...app.offer,
          offeredRole: payload.offeredRole ?? app.offer.offeredRole,
          packageCtcLpa: payload.packageCtcLpa ?? app.offer.packageCtcLpa,
          joiningDate:
            payload.joiningDate !== undefined ? payload.joiningDate || null : app.offer.joiningDate,
          offerDeadline:
            payload.offerDeadline !== undefined
              ? payload.offerDeadline || null
              : app.offer.offerDeadline,
          offerReference:
            payload.offerReference !== undefined
              ? payload.offerReference || null
              : app.offer.offerReference,
          notes: payload.notes !== undefined ? payload.notes || null : app.offer.notes,
          updatedAt: new Date().toISOString(),
        };
        writeStore(state);
        return app.offer;
      }
    }
    throw new Error('Offer not found.');
  },
  updateOfferStatus: async (offerId: string, status: OfferStatus) => {
    const state = readStore();
    for (const app of state.applications) {
      if (app.offer?.id === offerId) {
        const now = new Date().toISOString();
        app.offer = {
          ...app.offer,
          status,
          respondedAt: status === 'accepted' || status === 'declined' ? now : app.offer.respondedAt,
          updatedAt: now,
        };
        writeStore(state);
        return app.offer;
      }
    }
    throw new Error('Offer not found.');
  },
};
