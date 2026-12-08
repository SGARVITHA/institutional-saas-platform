import type {
  AcademicCatalog,
  AnnouncementRecord,
  ApplicationRecord,
  ApplicationStatus,
  CompanyPayload,
  CompanyRecord,
  DrivePayload,
  DriveRecord,
  DriveStatus,
  EligibilityRosterResponse,
  EligibilityRules,
  OfficerDashboardResponse,
  PlacementAnalyticsResponse,
  StudentAcademicProfile,
  StudentOverviewResponse,
} from './placementsApi';

const PROTO_ROLE_KEY = 'campusops_prototype_role';
export type PrototypeDemoRole = 'placement_officer' | 'student' | 'hod';

let prototypeEnabled = false;
let prototypeRole: PrototypeDemoRole = 'placement_officer';

function readStoredRole(): PrototypeDemoRole {
  if (typeof window === 'undefined') return prototypeRole;
  try {
    const val = window.sessionStorage.getItem(PROTO_ROLE_KEY);
    if (val === 'placement_officer' || val === 'student' || val === 'hod') {
      return val;
    }
  } catch {
    // ignore storage access issues
  }
  return prototypeRole;
}

export function setPrototypeSession(enabled: boolean, role?: PrototypeDemoRole) {
  prototypeEnabled = enabled;
  if (role) {
    prototypeRole = role;
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem(PROTO_ROLE_KEY, role);
      } catch {
        // ignore storage access issues
      }
    }
  }
}

export function isPrototypeSession(): boolean {
  if (prototypeEnabled) return true;
  if (typeof window !== 'undefined') {
    return window.location.pathname.startsWith('/prototype/placements');
  }
  return false;
}

export function getPrototypeRole(): PrototypeDemoRole {
  return readStoredRole();
}

const DEMO_STUDENTS: StudentAcademicProfile[] = [
  {
    studentId: 'stu-demo-1',
    fullName: 'Aarav Krishnan',
    regNo: '22CSE104',
    department: 'CSE',
    program: 'B.E.',
    batch: '2022-2026',
    graduationYear: 2026,
    cgpa: 8.75,
    activeBacklogs: 0,
    academicDataSource: 'synthetic_adapter',
  },
  {
    studentId: 'stu-demo-2',
    fullName: 'Divya Lakshmi N',
    regNo: '22IT218',
    department: 'IT',
    program: 'B.Tech',
    batch: '2022-2026',
    graduationYear: 2026,
    cgpa: 8.42,
    activeBacklogs: 0,
    academicDataSource: 'synthetic_adapter',
  },
  {
    studentId: 'stu-demo-3',
    fullName: 'Rohan Sundaram',
    regNo: '22ECE309',
    department: 'ECE',
    program: 'B.E.',
    batch: '2022-2026',
    graduationYear: 2026,
    cgpa: 7.65,
    activeBacklogs: 0,
    academicDataSource: 'synthetic_adapter',
  },
  {
    studentId: 'stu-demo-4',
    fullName: 'Meenakshi V',
    regNo: '22CSE142',
    department: 'CSE',
    program: 'B.E.',
    batch: '2022-2026',
    graduationYear: 2026,
    cgpa: 6.8,
    activeBacklogs: 1,
    academicDataSource: 'synthetic_adapter',
  },
  {
    studentId: 'stu-demo-5',
    fullName: 'Karthikeyan R',
    regNo: '22MECH411',
    department: 'MECH',
    program: 'B.E.',
    batch: '2022-2026',
    graduationYear: 2026,
    cgpa: 7.4,
    activeBacklogs: 0,
    academicDataSource: 'synthetic_adapter',
  },
  {
    studentId: 'stu-demo-6',
    fullName: 'Sneha Balasubramanian',
    regNo: '22AIDS507',
    department: 'AIDS',
    program: 'B.Tech',
    batch: '2022-2026',
    graduationYear: 2026,
    cgpa: 9.12,
    activeBacklogs: 0,
    academicDataSource: 'synthetic_adapter',
  },
];

const ACTIVE_STUDENT_ID = 'stu-demo-1';

const now = Date.now();
const daysFromNow = (d: number) => new Date(now + d * 86400_000).toISOString();

const companies: CompanyRecord[] = [
  {
    id: 'co-meridian',
    name: 'Meridian Systems',
    industry: 'Enterprise Software',
    website: 'https://meridian-systems.example.test',
    location: 'Chennai, TN',
    description: 'Cloud-native enterprise workflow and analytics platforms.',
    contactName: 'Ananya Rao',
    contactEmail: 'campus@meridian-systems.example.test',
    contactPhone: '+91-44-4000-1101',
    status: 'active',
    createdAt: daysFromNow(-40),
    updatedAt: daysFromNow(-5),
  },
  {
    id: 'co-northstar',
    name: 'Northstar Analytics',
    industry: 'Data & Analytics',
    website: 'https://northstar-analytics.example.test',
    location: 'Bengaluru, KA',
    description: 'Applied data engineering and BI solutions for manufacturing.',
    contactName: 'Vikram Menon',
    contactEmail: 'talent@northstar-analytics.example.test',
    contactPhone: '+91-80-4000-2202',
    status: 'active',
    createdAt: daysFromNow(-35),
    updatedAt: daysFromNow(-4),
  },
  {
    id: 'co-veridian',
    name: 'Veridian Cloud',
    industry: 'Cloud Infrastructure',
    website: 'https://veridian-cloud.example.test',
    location: 'Hyderabad, TS',
    description: 'Distributed storage and reliability engineering services.',
    contactName: 'Priya Subramanian',
    contactEmail: 'university@veridian-cloud.example.test',
    contactPhone: '+91-40-4000-3303',
    status: 'active',
    createdAt: daysFromNow(-28),
    updatedAt: daysFromNow(-3),
  },
  {
    id: 'co-crestline',
    name: 'Crestline Engineering',
    industry: 'Core Engineering',
    website: 'https://crestline-eng.example.test',
    location: 'Coimbatore, TN',
    description: 'Embedded systems and industrial automation hardware.',
    contactName: 'Karthik Iyer',
    contactEmail: 'hr@crestline-eng.example.test',
    contactPhone: '+91-422-4000-4404',
    status: 'active',
    createdAt: daysFromNow(-50),
    updatedAt: daysFromNow(-2),
  },
];

const drives: DriveRecord[] = [
  {
    id: 'drv-1',
    companyId: 'co-meridian',
    companyName: 'Meridian Systems',
    companyIndustry: 'Enterprise Software',
    title: 'Associate Software Engineer',
    jobDescription:
      'Build scalable TypeScript and PostgreSQL services across Meridian enterprise products. Includes 12-week structured mentorship and product engineering rotation.',
    jobType: 'full_time',
    workLocation: 'Chennai (Hybrid)',
    packageCtc: '8.5 LPA',
    packageNumeric: 8.5,
    positionsAvailable: 18,
    applicationOpenAt: daysFromNow(-7),
    applicationCloseAt: daysFromNow(12),
    driveDate: daysFromNow(15),
    interviewDate: daysFromNow(17),
    status: 'published',
    createdAt: daysFromNow(-10),
    updatedAt: daysFromNow(-7),
    eligibility: {
      allowedDepartments: ['CSE', 'IT', 'ECE'],
      allowedPrograms: ['B.E.', 'B.Tech'],
      allowedBatches: ['2022-2026'],
      graduationYears: [2026],
      minCgpa: 7.0,
      maxBacklogs: 0,
      additionalNotes: 'No active arrears at the time of assessment.',
    },
  },
  {
    id: 'drv-2',
    companyId: 'co-northstar',
    companyName: 'Northstar Analytics',
    companyIndustry: 'Data & Analytics',
    title: 'Data Engineering Intern (PPO)',
    jobDescription:
      'Six-month paid internship building SQL pipelines and quality checks with full-time conversion opportunity.',
    jobType: 'internship_to_ppo',
    workLocation: 'Bengaluru',
    packageCtc: '₹35,000/mo · 9.0 LPA PPO',
    packageNumeric: 9.0,
    positionsAvailable: 10,
    applicationOpenAt: daysFromNow(-4),
    applicationCloseAt: daysFromNow(9),
    driveDate: daysFromNow(13),
    interviewDate: daysFromNow(15),
    status: 'published',
    createdAt: daysFromNow(-6),
    updatedAt: daysFromNow(-4),
    eligibility: {
      allowedDepartments: ['CSE', 'IT', 'AIDS'],
      allowedPrograms: ['B.E.', 'B.Tech'],
      allowedBatches: ['2022-2026'],
      graduationYears: [2026],
      minCgpa: 7.5,
      maxBacklogs: 0,
      additionalNotes: 'Strong SQL and Python fundamentals preferred.',
    },
  },
  {
    id: 'drv-3',
    companyId: 'co-veridian',
    companyName: 'Veridian Cloud',
    companyIndustry: 'Cloud Infrastructure',
    title: 'Cloud Reliability Analyst',
    jobDescription:
      'Monitor distributed Linux infrastructure, automate incident runbooks, and collaborate with SRE teams.',
    jobType: 'full_time',
    workLocation: 'Hyderabad',
    packageCtc: '7.8 LPA',
    packageNumeric: 7.8,
    positionsAvailable: 8,
    applicationOpenAt: daysFromNow(2),
    applicationCloseAt: daysFromNow(18),
    driveDate: daysFromNow(22),
    interviewDate: daysFromNow(24),
    status: 'draft',
    createdAt: daysFromNow(-2),
    updatedAt: daysFromNow(-1),
    eligibility: {
      allowedDepartments: ['CSE', 'IT', 'ECE', 'AIDS'],
      allowedPrograms: [],
      allowedBatches: ['2022-2026'],
      graduationYears: [2026],
      minCgpa: 7.0,
      maxBacklogs: 0,
      additionalNotes: null,
    },
  },
  {
    id: 'drv-4',
    companyId: 'co-crestline',
    companyName: 'Crestline Engineering',
    companyIndustry: 'Core Engineering',
    title: 'Embedded Systems Trainee',
    jobDescription:
      'Firmware verification and industrial controller testing on ARM Cortex hardware platforms.',
    jobType: 'full_time',
    workLocation: 'Coimbatore',
    packageCtc: '6.2 LPA',
    packageNumeric: 6.2,
    positionsAvailable: 12,
    applicationOpenAt: daysFromNow(-25),
    applicationCloseAt: daysFromNow(-5),
    driveDate: daysFromNow(-3),
    interviewDate: daysFromNow(-1),
    status: 'closed',
    createdAt: daysFromNow(-27),
    updatedAt: daysFromNow(-5),
    eligibility: {
      allowedDepartments: ['ECE', 'MECH'],
      allowedPrograms: ['B.E.'],
      allowedBatches: ['2022-2026'],
      graduationYears: [2026],
      minCgpa: 6.5,
      maxBacklogs: 1,
      additionalNotes: null,
    },
  },
  {
    id: 'drv-5',
    companyId: 'co-veridian',
    companyName: 'Veridian Cloud',
    companyIndustry: 'Cloud Infrastructure',
    title: 'Distributed Systems Engineer (Honors)',
    jobDescription:
      'High-throughput storage engine development for honors-track graduating engineers.',
    jobType: 'full_time',
    workLocation: 'Hyderabad',
    packageCtc: '12.0 LPA',
    packageNumeric: 12.0,
    positionsAvailable: 5,
    applicationOpenAt: daysFromNow(-2),
    applicationCloseAt: daysFromNow(14),
    driveDate: daysFromNow(19),
    interviewDate: daysFromNow(21),
    status: 'published',
    createdAt: daysFromNow(-3),
    updatedAt: daysFromNow(-2),
    eligibility: {
      allowedDepartments: ['CSE', 'IT', 'AIDS'],
      allowedPrograms: ['B.E.', 'B.Tech'],
      allowedBatches: ['2022-2026'],
      graduationYears: [2026],
      minCgpa: 9.0,
      maxBacklogs: 0,
      additionalNotes: 'Honors CGPA threshold 9.00+.',
    },
  },
  {
    id: 'drv-6',
    companyId: 'co-veridian',
    companyName: 'Veridian Cloud',
    companyIndustry: 'Cloud Infrastructure',
    title: 'Junior Platform Engineer',
    jobDescription:
      'Early-intake campus offer for platform automation and telemetry services.',
    jobType: 'full_time',
    workLocation: 'Hyderabad',
    packageCtc: '7.5 LPA',
    packageNumeric: 7.5,
    positionsAvailable: 6,
    applicationOpenAt: daysFromNow(-30),
    applicationCloseAt: daysFromNow(-15),
    driveDate: daysFromNow(-12),
    interviewDate: daysFromNow(-10),
    status: 'closed',
    createdAt: daysFromNow(-32),
    updatedAt: daysFromNow(-10),
    eligibility: {
      allowedDepartments: ['CSE', 'IT'],
      allowedPrograms: ['B.E.', 'B.Tech'],
      allowedBatches: ['2022-2026'],
      graduationYears: [2026],
      minCgpa: 7.5,
      maxBacklogs: 0,
      additionalNotes: null,
    },
  },
];

const applications: ApplicationRecord[] = [
  {
    id: 'app-0',
    driveId: 'drv-6',
    driveTitle: 'Junior Platform Engineer',
    companyId: 'co-veridian',
    companyName: 'Veridian Cloud',
    jobType: 'full_time',
    packageCtc: '7.5 LPA',
    driveDate: daysFromNow(-12),
    interviewDate: daysFromNow(-10),
    studentId: 'stu-demo-1',
    studentName: 'Aarav Krishnan',
    studentRegNo: '22CSE104',
    studentDepartment: 'CSE',
    studentProgram: 'B.E.',
    studentBatch: '2022-2026',
    studentCgpa: 8.75,
    status: 'selected',
    studentNote: 'Interested in distributed telemetry and cloud automation.',
    officerNote: 'Offer extended following final panel.',
    offerCtc: '7.5 LPA',
    appliedAt: daysFromNow(-25),
    withdrawnAt: null,
    statusUpdatedAt: daysFromNow(-9),
    history: [
      {
        id: 'h-01',
        fromStatus: null,
        toStatus: 'applied',
        changedBy: 'stu-demo-1',
        changedByName: 'Aarav Krishnan',
        note: 'Application submitted.',
        changedAt: daysFromNow(-25),
      },
      {
        id: 'h-02',
        fromStatus: 'applied',
        toStatus: 'interview',
        changedBy: 'off-demo',
        changedByName: 'Placement Officer',
        note: 'Shortlisted directly to technical panel.',
        changedAt: daysFromNow(-12),
      },
      {
        id: 'h-03',
        fromStatus: 'interview',
        toStatus: 'selected',
        changedBy: 'off-demo',
        changedByName: 'Placement Officer',
        note: 'Offer extended following final panel.',
        changedAt: daysFromNow(-9),
      },
    ],
  },
  {
    id: 'app-1',
    driveId: 'drv-1',
    driveTitle: 'Associate Software Engineer',
    companyId: 'co-meridian',
    companyName: 'Meridian Systems',
    jobType: 'full_time',
    packageCtc: '8.5 LPA',
    driveDate: drives[0].driveDate,
    interviewDate: drives[0].interviewDate,
    studentId: 'stu-demo-1',
    studentName: 'Aarav Krishnan',
    studentRegNo: '22CSE104',
    studentDepartment: 'CSE',
    studentProgram: 'B.E.',
    studentBatch: '2022-2026',
    studentCgpa: 8.75,
    status: 'interview',
    studentNote: 'Built campus scheduling microservices in TypeScript and PostgreSQL.',
    officerNote: 'Cleared online coding assessment (94/100); scheduled for technical round.',
    offerCtc: null,
    appliedAt: daysFromNow(-5),
    withdrawnAt: null,
    statusUpdatedAt: daysFromNow(-1),
    history: [
      {
        id: 'h-1',
        fromStatus: null,
        toStatus: 'applied',
        changedBy: 'stu-demo-1',
        changedByName: 'Aarav Krishnan',
        note: 'Application submitted.',
        changedAt: daysFromNow(-5),
      },
      {
        id: 'h-2',
        fromStatus: 'applied',
        toStatus: 'shortlisted',
        changedBy: 'off-demo',
        changedByName: 'Placement Officer',
        note: 'CGPA & skill shortlist approved.',
        changedAt: daysFromNow(-3),
      },
      {
        id: 'h-3',
        fromStatus: 'shortlisted',
        toStatus: 'interview',
        changedBy: 'off-demo',
        changedByName: 'Placement Officer',
        note: 'Cleared online coding assessment (94/100); scheduled for technical round.',
        changedAt: daysFromNow(-1),
      },
    ],
  },
  {
    id: 'app-2',
    driveId: 'drv-1',
    driveTitle: 'Associate Software Engineer',
    companyId: 'co-meridian',
    companyName: 'Meridian Systems',
    jobType: 'full_time',
    packageCtc: '8.5 LPA',
    driveDate: drives[0].driveDate,
    interviewDate: drives[0].interviewDate,
    studentId: 'stu-demo-2',
    studentName: 'Divya Lakshmi N',
    studentRegNo: '22IT218',
    studentDepartment: 'IT',
    studentProgram: 'B.Tech',
    studentBatch: '2022-2026',
    studentCgpa: 8.42,
    status: 'shortlisted',
    studentNote: null,
    officerNote: 'Shortlisted for assessment round.',
    offerCtc: null,
    appliedAt: daysFromNow(-4),
    withdrawnAt: null,
    statusUpdatedAt: daysFromNow(-2),
    history: [
      {
        id: 'h-4',
        fromStatus: null,
        toStatus: 'applied',
        changedBy: 'stu-demo-2',
        changedByName: 'Divya Lakshmi N',
        note: null,
        changedAt: daysFromNow(-4),
      },
      {
        id: 'h-5',
        fromStatus: 'applied',
        toStatus: 'shortlisted',
        changedBy: 'off-demo',
        changedByName: 'Placement Officer',
        note: 'Shortlisted for assessment round.',
        changedAt: daysFromNow(-2),
      },
    ],
  },
  {
    id: 'app-3',
    driveId: 'drv-2',
    driveTitle: 'Data Engineering Intern (PPO)',
    companyId: 'co-northstar',
    companyName: 'Northstar Analytics',
    jobType: 'internship_to_ppo',
    packageCtc: '₹35,000/mo · 9.0 LPA PPO',
    driveDate: drives[1].driveDate,
    interviewDate: drives[1].interviewDate,
    studentId: 'stu-demo-6',
    studentName: 'Sneha Balasubramanian',
    studentRegNo: '22AIDS507',
    studentDepartment: 'AIDS',
    studentProgram: 'B.Tech',
    studentBatch: '2022-2026',
    studentCgpa: 9.12,
    status: 'selected',
    studentNote: 'Completed SQL & distributed ETL capstone project.',
    officerNote: 'PPO offer confirmed after panel review.',
    offerCtc: '9.0 LPA',
    appliedAt: daysFromNow(-3),
    withdrawnAt: null,
    statusUpdatedAt: daysFromNow(-1),
    history: [
      {
        id: 'h-6',
        fromStatus: null,
        toStatus: 'applied',
        changedBy: 'stu-demo-6',
        changedByName: 'Sneha Balasubramanian',
        note: null,
        changedAt: daysFromNow(-3),
      },
      {
        id: 'h-7',
        fromStatus: 'applied',
        toStatus: 'selected',
        changedBy: 'off-demo',
        changedByName: 'Placement Officer',
        note: 'PPO offer confirmed after panel review.',
        changedAt: daysFromNow(-1),
      },
    ],
  },
  {
    id: 'app-4',
    driveId: 'drv-4',
    driveTitle: 'Embedded Systems Trainee',
    companyId: 'co-crestline',
    companyName: 'Crestline Engineering',
    jobType: 'full_time',
    packageCtc: '6.2 LPA',
    driveDate: drives[3].driveDate,
    interviewDate: drives[3].interviewDate,
    studentId: 'stu-demo-3',
    studentName: 'Rohan Sundaram',
    studentRegNo: '22ECE309',
    studentDepartment: 'ECE',
    studentProgram: 'B.E.',
    studentBatch: '2022-2026',
    studentCgpa: 7.65,
    status: 'selected',
    studentNote: null,
    officerNote: 'Selected in core hardware panel.',
    offerCtc: '6.2 LPA',
    appliedAt: daysFromNow(-15),
    withdrawnAt: null,
    statusUpdatedAt: daysFromNow(-2),
    history: [
      {
        id: 'h-8',
        fromStatus: null,
        toStatus: 'applied',
        changedBy: 'stu-demo-3',
        changedByName: 'Rohan Sundaram',
        note: null,
        changedAt: daysFromNow(-15),
      },
      {
        id: 'h-9',
        fromStatus: 'applied',
        toStatus: 'selected',
        changedBy: 'off-demo',
        changedByName: 'Placement Officer',
        note: 'Selected in core hardware panel.',
        changedAt: daysFromNow(-2),
      },
    ],
  },
  {
    id: 'app-5',
    driveId: 'drv-4',
    driveTitle: 'Embedded Systems Trainee',
    companyId: 'co-crestline',
    companyName: 'Crestline Engineering',
    jobType: 'full_time',
    packageCtc: '6.2 LPA',
    driveDate: drives[3].driveDate,
    interviewDate: drives[3].interviewDate,
    studentId: 'stu-demo-5',
    studentName: 'Karthikeyan R',
    studentRegNo: '22MECH411',
    studentDepartment: 'MECH',
    studentProgram: 'B.E.',
    studentBatch: '2022-2026',
    studentCgpa: 7.4,
    status: 'rejected',
    studentNote: null,
    officerNote: 'Did not clear firmware debugging lab.',
    offerCtc: null,
    appliedAt: daysFromNow(-14),
    withdrawnAt: null,
    statusUpdatedAt: daysFromNow(-2),
    history: [
      {
        id: 'h-10',
        fromStatus: null,
        toStatus: 'applied',
        changedBy: 'stu-demo-5',
        changedByName: 'Karthikeyan R',
        note: null,
        changedAt: daysFromNow(-14),
      },
      {
        id: 'h-11',
        fromStatus: 'applied',
        toStatus: 'rejected',
        changedBy: 'off-demo',
        changedByName: 'Placement Officer',
        note: 'Did not clear firmware debugging lab.',
        changedAt: daysFromNow(-2),
      },
    ],
  },
];

const announcements: AnnouncementRecord[] = [
  {
    id: 'ann-1',
    driveId: 'drv-1',
    driveTitle: 'Associate Software Engineer',
    title: 'Meridian Systems Pre-Placement Briefing',
    body: 'All eligible CSE, IT, and ECE students should attend the briefing in Main Auditorium on Friday at 10:30 AM.',
    audienceDepartments: ['CSE', 'IT', 'ECE'],
    publishedAt: daysFromNow(-2),
  },
  {
    id: 'ann-2',
    driveId: null,
    driveTitle: null,
    title: 'Semester Placement Readiness Checklist',
    body: 'Verify your academic transcripts and resume PDF before submitting drive applications.',
    audienceDepartments: [],
    publishedAt: daysFromNow(-5),
  },
];

function evaluateEligibility(student: StudentAcademicProfile, rules: EligibilityRules) {
  const reasons: string[] = [];
  if (
    rules.allowedDepartments.length > 0 &&
    !rules.allowedDepartments.includes(student.department)
  ) {
    reasons.push(
      `Department ${student.department} is not in eligible departments (${rules.allowedDepartments.join(', ')}).`
    );
  }
  if (rules.allowedPrograms.length > 0 && !rules.allowedPrograms.includes(student.program)) {
    reasons.push(
      `Program ${student.program} is not in eligible programs (${rules.allowedPrograms.join(', ')}).`
    );
  }
  if (rules.allowedBatches.length > 0 && !rules.allowedBatches.includes(student.batch)) {
    reasons.push(
      `Batch ${student.batch} is not in eligible batches (${rules.allowedBatches.join(', ')}).`
    );
  }
  if (
    rules.graduationYears.length > 0 &&
    !rules.graduationYears.includes(student.graduationYear)
  ) {
    reasons.push(`Graduation year ${student.graduationYear} does not match eligible years.`);
  }
  if (student.cgpa < rules.minCgpa) {
    reasons.push(
      `CGPA ${student.cgpa.toFixed(2)} is below the required minimum of ${rules.minCgpa.toFixed(2)}.`
    );
  }
  if (student.activeBacklogs > rules.maxBacklogs) {
    reasons.push(
      `Active backlogs (${student.activeBacklogs}) exceed the allowed limit of ${rules.maxBacklogs}.`
    );
  }
  return { eligible: reasons.length === 0, reasons };
}

export const protoApi = {
  getCatalog(): AcademicCatalog {
    return {
      departments: ['AIDS', 'CSE', 'ECE', 'EEE', 'IT', 'MECH'],
      programs: ['B.E.', 'B.Tech', 'M.E.'],
      batches: ['2022-2026', '2023-2027', '2024-2028'],
      graduationYears: [2026, 2027, 2028],
      academicDataSource: 'synthetic_adapter',
      dependencyNote: 'Interactive prototype using synthetic RMKEC Demo records.',
    };
  },

  getDashboard(): OfficerDashboardResponse {
    const placedIds = new Set(applications.filter((a) => a.status === 'selected').map((a) => a.studentId));
    const statusDistribution: Record<ApplicationStatus, number> = {
      applied: 0,
      shortlisted: 0,
      assessment: 0,
      interview: 0,
      selected: 0,
      rejected: 0,
      withdrawn: 0,
    };
    for (const a of applications) statusDistribution[a.status] += 1;

    const deptMap = new Map<string, { department: string; totalStudents: number; placed: number; applications: number }>();
    for (const s of DEMO_STUDENTS) {
      const entry = deptMap.get(s.department) ?? { department: s.department, totalStudents: 0, placed: 0, applications: 0 };
      entry.totalStudents += 1;
      if (placedIds.has(s.studentId)) entry.placed += 1;
      deptMap.set(s.department, entry);
    }
    for (const a of applications) {
      if (a.status === 'withdrawn') continue;
      const entry = deptMap.get(a.studentDepartment);
      if (entry) entry.applications += 1;
    }

    return {
      metrics: {
        totalCompanies: companies.length,
        activeCompanies: companies.filter((c) => c.status === 'active').length,
        totalDrives: drives.length,
        publishedDrives: drives.filter((d) => d.status === 'published').length,
        upcomingDrives: drives.filter((d) => d.status === 'published').length,
        totalApplications: applications.filter((a) => a.status !== 'withdrawn').length,
        activeApplications: applications.filter((a) =>
          ['applied', 'shortlisted', 'assessment', 'interview'].includes(a.status)
        ).length,
        totalStudents: DEMO_STUDENTS.length,
        studentsPlaced: placedIds.size,
        studentsNotPlaced: DEMO_STUDENTS.length - placedIds.size,
        placementPercentage: Math.round((placedIds.size / DEMO_STUDENTS.length) * 1000) / 10,
      },
      statusDistribution,
      departmentStats: Array.from(deptMap.values()).map((d) => ({
        ...d,
        placementRate: Math.round((d.placed / d.totalStudents) * 1000) / 10,
      })),
      topCompanies: companies.map((c) => ({
        id: c.id,
        name: c.name,
        offers: applications.filter((a) => a.companyId === c.id && a.status === 'selected').length,
        applications: applications.filter((a) => a.companyId === c.id && a.status !== 'withdrawn').length,
      })),
      recentActivities: applications.slice(0, 5).map((a) => ({
        id: a.id,
        title: `${a.studentName} · ${a.status.toUpperCase()} for ${a.driveTitle}`,
        meta: `${a.companyName} · ${new Date(a.statusUpdatedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`,
        status: a.status,
      })),
      upcomingEvents: drives
        .filter((d) => d.status === 'published')
        .map((d) => {
          const dt = new Date(d.driveDate ?? d.applicationCloseAt);
          return {
            id: d.id,
            title: `${d.companyName} — ${d.title}`,
            dateIso: dt.toISOString(),
            day: String(dt.getDate()).padStart(2, '0'),
            month: dt.toLocaleDateString('en-US', { month: 'short' }),
            time: 'Drive Scheduled',
            location: d.workLocation,
          };
        }),
      monthlyTrends: [
        { label: 'Oct 26', applications: 2, selected: 1 },
        { label: 'Nov 26', applications: 3, selected: 1 },
        { label: 'Dec 26', applications: applications.length, selected: placedIds.size },
      ],
      announcements: [...announcements],
      academicDataSource: 'synthetic_adapter',
    };
  },

  listCompanies(params: { search?: string; status?: string }) {
    let list = companies.map((c) => ({
      ...c,
      driveCount: drives.filter((d) => d.companyId === c.id).length,
      selectedCount: applications.filter((a) => a.companyId === c.id && a.status === 'selected').length,
    }));
    if (params.status) list = list.filter((c) => c.status === params.status);
    if (params.search) {
      const q = params.search.toLowerCase();
      list = list.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.industry.toLowerCase().includes(q) ||
          c.location.toLowerCase().includes(q)
      );
    }
    return { data: list, meta: { page: 1, pageSize: 20, total: list.length } };
  },

  getCompanyDetail(id: string) {
    const company = companies.find((c) => c.id === id);
    if (!company) throw new Error('Company not found.');
    const coDrives = drives.filter((d) => d.companyId === id);
    const coApps = applications.filter((a) => a.companyId === id);
    return {
      company,
      drives: coDrives,
      history: {
        totalDrives: coDrives.length,
        totalApplications: coApps.filter((a) => a.status !== 'withdrawn').length,
        totalSelected: coApps.filter((a) => a.status === 'selected').length,
      },
    };
  },

  createCompany(payload: CompanyPayload): CompanyRecord {
    const created: CompanyRecord = {
      id: `co-${Date.now()}`,
      name: payload.name,
      industry: payload.industry,
      website: payload.website ?? null,
      location: payload.location,
      description: payload.description ?? null,
      contactName: payload.contactName ?? null,
      contactEmail: payload.contactEmail ?? null,
      contactPhone: payload.contactPhone ?? null,
      status: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    companies.unshift(created);
    return created;
  },

  updateCompany(id: string, payload: Partial<CompanyPayload>): CompanyRecord {
    const co = companies.find((c) => c.id === id);
    if (!co) throw new Error('Company not found.');
    Object.assign(co, payload, { updatedAt: new Date().toISOString() });
    return { ...co };
  },

  setCompanyStatus(id: string, status: 'active' | 'archived'): CompanyRecord {
    const co = companies.find((c) => c.id === id);
    if (!co) throw new Error('Company not found.');
    if (
      status === 'archived' &&
      drives.some((d) => d.companyId === id && d.status === 'published')
    ) {
      throw new Error('Close or unpublish active placement drives before archiving this company.');
    }
    co.status = status;
    co.updatedAt = new Date().toISOString();
    return { ...co };
  },

  listDrives(params: { search?: string; status?: string; jobType?: string }) {
    let list = drives.map((d) => {
      const rules = d.eligibility!;
      const eligibleCount = DEMO_STUDENTS.filter((s) => evaluateEligibility(s, rules).eligible).length;
      const dApps = applications.filter((a) => a.driveId === d.id);
      return {
        ...d,
        applicationCount: dApps.filter((a) => a.status !== 'withdrawn').length,
        selectedCount: dApps.filter((a) => a.status === 'selected').length,
        eligibleStudentCount: eligibleCount,
      };
    });
    if (params.status) list = list.filter((d) => d.status === params.status);
    if (params.jobType) list = list.filter((d) => d.jobType === params.jobType);
    if (params.search) {
      const q = params.search.toLowerCase();
      list = list.filter(
        (d) =>
          d.title.toLowerCase().includes(q) ||
          d.companyName.toLowerCase().includes(q) ||
          d.workLocation.toLowerCase().includes(q)
      );
    }
    return { data: list, meta: { page: 1, pageSize: 20, total: list.length } };
  },

  getDriveDetail(id: string) {
    const drive = drives.find((d) => d.id === id);
    if (!drive) throw new Error('Drive not found.');
    const company = companies.find((c) => c.id === drive.companyId) ?? null;
    const eligCount = DEMO_STUDENTS.filter(
      (s) => evaluateEligibility(s, drive.eligibility!).eligible
    ).length;
    return {
      drive: { ...drive },
      company,
      eligibilitySummary: {
        eligibleCount: eligCount,
        ineligibleCount: DEMO_STUDENTS.length - eligCount,
        totalStudents: DEMO_STUDENTS.length,
        academicDataSource: 'synthetic_adapter' as const,
      },
    };
  },

  createDrive(payload: DrivePayload): DriveRecord {
    const company = companies.find((c) => c.id === payload.companyId);
    const created: DriveRecord = {
      id: `drv-${Date.now()}`,
      companyId: payload.companyId,
      companyName: company?.name ?? 'Partner Company',
      companyIndustry: company?.industry,
      title: payload.title,
      jobDescription: payload.jobDescription,
      jobType: payload.jobType,
      workLocation: payload.workLocation,
      packageCtc: payload.packageCtc,
      packageNumeric: payload.packageNumeric ?? null,
      positionsAvailable: payload.positionsAvailable,
      applicationOpenAt: payload.applicationOpenAt,
      applicationCloseAt: payload.applicationCloseAt,
      driveDate: payload.driveDate ?? null,
      interviewDate: payload.interviewDate ?? null,
      status: 'draft',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      eligibility: payload.eligibility ?? {
        allowedDepartments: [],
        allowedPrograms: [],
        allowedBatches: [],
        graduationYears: [],
        minCgpa: 0,
        maxBacklogs: 0,
        additionalNotes: null,
      },
    };
    drives.unshift(created);
    return created;
  },

  updateDrive(id: string, payload: Partial<DrivePayload>): DriveRecord {
    const d = drives.find((item) => item.id === id);
    if (!d) throw new Error('Drive not found.');
    Object.assign(d, payload, { updatedAt: new Date().toISOString() });
    return { ...d };
  },

  transitionDriveStatus(
    id: string,
    action: 'publish' | 'unpublish' | 'close' | 'archive'
  ): DriveRecord {
    const d = drives.find((item) => item.id === id);
    if (!d) throw new Error('Drive not found.');
    const map: Record<typeof action, DriveStatus> = {
      publish: 'published',
      unpublish: 'draft',
      close: 'closed',
      archive: 'archived',
    };
    d.status = map[action];
    d.updatedAt = new Date().toISOString();
    return { ...d };
  },

  getDriveEligibility(id: string): EligibilityRosterResponse {
    const d = drives.find((item) => item.id === id);
    if (!d) throw new Error('Drive not found.');
    const rules = d.eligibility!;
    const evals = DEMO_STUDENTS.map((s) => ({
      ...s,
      ...evaluateEligibility(s, rules),
    }));
    return {
      driveId: d.id,
      driveTitle: d.title,
      rules,
      academicDataSource: 'synthetic_adapter',
      summary: {
        totalStudents: evals.length,
        eligibleCount: evals.filter((e) => e.eligible).length,
        ineligibleCount: evals.filter((e) => !e.eligible).length,
      },
      students: evals,
    };
  },

  updateDriveEligibility(id: string, rules: EligibilityRules): EligibilityRules {
    const d = drives.find((item) => item.id === id);
    if (!d) throw new Error('Drive not found.');
    d.eligibility = { ...rules };
    return { ...rules };
  },

  listApplications(params: {
    driveId?: string;
    status?: string;
    department?: string;
    search?: string;
  }) {
    let list = [...applications];
    if (params.driveId) list = list.filter((a) => a.driveId === params.driveId);
    if (params.status) list = list.filter((a) => a.status === params.status);
    if (params.department) list = list.filter((a) => a.studentDepartment === params.department);
    if (params.search) {
      const q = params.search.toLowerCase();
      list = list.filter(
        (a) =>
          a.studentName.toLowerCase().includes(q) ||
          a.studentRegNo.toLowerCase().includes(q) ||
          a.companyName.toLowerCase().includes(q) ||
          a.driveTitle.toLowerCase().includes(q)
      );
    }
    return { data: list, meta: { page: 1, pageSize: 20, total: list.length } };
  },

  getApplicationDetail(id: string): ApplicationRecord {
    const app = applications.find((a) => a.id === id);
    if (!app) throw new Error('Application not found.');
    return { ...app, history: [...(app.history ?? [])] };
  },

  updateApplicationStatus(
    id: string,
    payload: { status: ApplicationStatus; officerNote?: string | null; offerCtc?: string | null }
  ): ApplicationRecord {
    const app = applications.find((a) => a.id === id);
    if (!app) throw new Error('Application not found.');
    const from = app.status;
    app.status = payload.status;
    if (payload.officerNote !== undefined) app.officerNote = payload.officerNote;
    if (payload.offerCtc !== undefined) app.offerCtc = payload.offerCtc;
    app.statusUpdatedAt = new Date().toISOString();
    app.history = [
      ...(app.history ?? []),
      {
        id: `h-${Date.now()}`,
        fromStatus: from,
        toStatus: payload.status,
        changedBy: 'off-demo',
        changedByName: 'Placement Officer',
        note: payload.officerNote ?? null,
        changedAt: app.statusUpdatedAt,
      },
    ];
    return { ...app };
  },

  applyToDrive(driveId: string, studentNote?: string): ApplicationRecord {
    const drive = drives.find((d) => d.id === driveId);
    if (!drive) throw new Error('Drive not found.');
    if (applications.some((a) => a.driveId === driveId && a.studentId === ACTIVE_STUDENT_ID)) {
      throw new Error('You have already applied for this drive.');
    }
    const student = DEMO_STUDENTS.find((s) => s.studentId === ACTIVE_STUDENT_ID)!;
    const elig = evaluateEligibility(student, drive.eligibility!);
    if (!elig.eligible) {
      throw new Error(elig.reasons[0] ?? 'Not eligible for this drive.');
    }
    const nowIso = new Date().toISOString();
    const created: ApplicationRecord = {
      id: `app-${Date.now()}`,
      driveId: drive.id,
      driveTitle: drive.title,
      companyId: drive.companyId,
      companyName: drive.companyName,
      jobType: drive.jobType,
      packageCtc: drive.packageCtc,
      driveDate: drive.driveDate,
      interviewDate: drive.interviewDate,
      studentId: student.studentId,
      studentName: student.fullName,
      studentRegNo: student.regNo,
      studentDepartment: student.department,
      studentProgram: student.program,
      studentBatch: student.batch,
      studentCgpa: student.cgpa,
      status: 'applied',
      studentNote: studentNote || null,
      officerNote: null,
      offerCtc: null,
      appliedAt: nowIso,
      withdrawnAt: null,
      statusUpdatedAt: nowIso,
      history: [
        {
          id: `h-${Date.now()}`,
          fromStatus: null,
          toStatus: 'applied',
          changedBy: student.studentId,
          changedByName: student.fullName,
          note: studentNote || null,
          changedAt: nowIso,
        },
      ],
    };
    applications.unshift(created);
    return created;
  },

  withdrawApplication(id: string, reason?: string): ApplicationRecord {
    const app = applications.find((a) => a.id === id && a.studentId === ACTIVE_STUDENT_ID);
    if (!app) throw new Error('Application not found.');
    const from = app.status;
    app.status = 'withdrawn';
    app.withdrawnAt = new Date().toISOString();
    app.statusUpdatedAt = app.withdrawnAt;
    app.studentNote = reason || app.studentNote;
    app.history = [
      ...(app.history ?? []),
      {
        id: `h-${Date.now()}`,
        fromStatus: from,
        toStatus: 'withdrawn',
        changedBy: ACTIVE_STUDENT_ID,
        changedByName: app.studentName,
        note: reason || null,
        changedAt: app.withdrawnAt,
      },
    ];
    return { ...app };
  },

  getStudentOverview(): StudentOverviewResponse {
    const student = DEMO_STUDENTS.find((s) => s.studentId === ACTIVE_STUDENT_ID)!;
    const myApps = applications.filter((a) => a.studentId === ACTIVE_STUDENT_ID);
    const appByDrive = new Map(myApps.map((a) => [a.driveId, a]));

    const studentDrives = drives
      .filter((d) => d.status === 'published' || d.status === 'closed')
      .map((d) => {
        const res = evaluateEligibility(student, d.eligibility!);
        return {
          ...d,
          eligible: res.eligible,
          eligibilityReasons: res.reasons,
          myApplication: appByDrive.get(d.id) ?? null,
        };
      });

    return {
      student,
      academicDataSource: 'synthetic_adapter',
      drives: studentDrives,
      applications: myApps,
      selectedPlacements: myApps.filter((a) => a.status === 'selected'),
      upcomingInterviews: myApps.filter((a) =>
        ['shortlisted', 'assessment', 'interview'].includes(a.status)
      ),
      announcements: [...announcements],
    };
  },

  createAnnouncement(payload: { title: string; body: string }): AnnouncementRecord {
    const created: AnnouncementRecord = {
      id: `ann-${Date.now()}`,
      driveId: null,
      driveTitle: null,
      title: payload.title,
      body: payload.body,
      audienceDepartments: [],
      publishedAt: new Date().toISOString(),
    };
    announcements.unshift(created);
    return created;
  },

  deleteAnnouncement(id: string) {
    const idx = announcements.findIndex((a) => a.id === id);
    if (idx >= 0) announcements.splice(idx, 1);
  },

  getAnalytics(params?: { department?: string; batch?: string }): PlacementAnalyticsResponse {
    let students = [...DEMO_STUDENTS];
    if (params?.department) students = students.filter((s) => s.department === params.department);
    if (params?.batch) students = students.filter((s) => s.batch === params.batch);
    const allowedIds = new Set(students.map((s) => s.studentId));
    const filteredApps = applications.filter((a) => allowedIds.has(a.studentId));
    const placedIds = new Set(filteredApps.filter((a) => a.status === 'selected').map((a) => a.studentId));

    const dash = this.getDashboard();

    return {
      academicDataSource: 'synthetic_adapter',
      companyStats: companies.map((c) => ({
        companyId: c.id,
        companyName: c.name,
        industry: c.industry,
        drivesCount: drives.filter((d) => d.companyId === c.id).length,
        applications: filteredApps.filter((a) => a.companyId === c.id && a.status !== 'withdrawn').length,
        selected: filteredApps.filter((a) => a.companyId === c.id && a.status === 'selected').length,
        rejected: filteredApps.filter((a) => a.companyId === c.id && a.status === 'rejected').length,
      })),
      driveStats: drives.map((d) => {
        const dApps = filteredApps.filter((a) => a.driveId === d.id);
        const nonW = dApps.filter((a) => a.status !== 'withdrawn').length;
        const selected = dApps.filter((a) => a.status === 'selected').length;
        return {
          driveId: d.id,
          title: d.title,
          companyName: d.companyName,
          status: d.status,
          positionsAvailable: d.positionsAvailable,
          applications: nonW,
          shortlisted: dApps.filter((a) => ['shortlisted', 'assessment', 'interview', 'selected'].includes(a.status)).length,
          selected,
          rejected: dApps.filter((a) => a.status === 'rejected').length,
          selectionRate: nonW > 0 ? Math.round((selected / nonW) * 1000) / 10 : 0,
        };
      }),
      departmentStats: dash.departmentStats
        .filter((d) => !params?.department || d.department === params.department)
        .map((d) => ({ ...d, selectedOffers: d.placed })),
      batchStats: [
        {
          batch: '2022-2026',
          graduationYear: 2026,
          totalStudents: students.length,
          placed: placedIds.size,
          applications: filteredApps.filter((a) => a.status !== 'withdrawn').length,
          placementRate: students.length > 0 ? Math.round((placedIds.size / students.length) * 1000) / 10 : 0,
        },
      ],
      funnel: {
        applied: filteredApps.length,
        shortlisted: filteredApps.filter((a) => ['shortlisted', 'assessment', 'interview', 'selected'].includes(a.status)).length,
        assessment: filteredApps.filter((a) => ['assessment', 'interview', 'selected'].includes(a.status)).length,
        interview: filteredApps.filter((a) => ['interview', 'selected'].includes(a.status)).length,
        selected: filteredApps.filter((a) => a.status === 'selected').length,
        rejected: filteredApps.filter((a) => a.status === 'rejected').length,
        withdrawn: filteredApps.filter((a) => a.status === 'withdrawn').length,
      },
      trends: dash.monthlyTrends,
    };
  },
};
