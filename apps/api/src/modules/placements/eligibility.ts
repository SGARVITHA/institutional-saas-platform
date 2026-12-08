import type { AppRole } from '../../core/auth.js';
import type { ApplicationStatus } from './placements.schemas.js';

export type AcademicDataSource = 'academic_module' | 'synthetic_adapter';

export interface StudentAcademicRecord {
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

export interface EligibilityCriteria {
  allowedDepartments: string[];
  allowedPrograms: string[];
  allowedBatches: string[];
  graduationYears: number[];
  minCgpa: number;
  maxBacklogs: number;
  additionalNotes: string | null;
}

export interface EligibilityEvaluation {
  eligible: boolean;
  reasons: string[];
}

export function evaluateStudentEligibility(
  student: StudentAcademicRecord,
  rules: EligibilityCriteria
): EligibilityEvaluation {
  const reasons: string[] = [];

  if (
    rules.allowedDepartments.length > 0 &&
    !rules.allowedDepartments
      .map((d) => d.trim().toUpperCase())
      .includes(student.department.trim().toUpperCase())
  ) {
    reasons.push(
      `Department ${student.department} is not in eligible departments (${rules.allowedDepartments.join(', ')}).`
    );
  }

  if (
    rules.allowedPrograms.length > 0 &&
    !rules.allowedPrograms
      .map((p) => p.trim().toLowerCase())
      .includes(student.program.trim().toLowerCase())
  ) {
    reasons.push(
      `Program ${student.program} is not in eligible programs (${rules.allowedPrograms.join(', ')}).`
    );
  }

  if (
    rules.allowedBatches.length > 0 &&
    !rules.allowedBatches
      .map((b) => b.trim().toLowerCase())
      .includes(student.batch.trim().toLowerCase())
  ) {
    reasons.push(
      `Batch ${student.batch} is not in eligible batches (${rules.allowedBatches.join(', ')}).`
    );
  }

  if (
    rules.graduationYears.length > 0 &&
    !rules.graduationYears.includes(student.graduationYear)
  ) {
    reasons.push(
      `Graduation year ${student.graduationYear} does not match eligible years (${rules.graduationYears.join(', ')}).`
    );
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

  return {
    eligible: reasons.length === 0,
    reasons,
  };
}

export const OFFICER_ALLOWED_TRANSITIONS: Record<ApplicationStatus, ApplicationStatus[]> = {
  applied: ['shortlisted', 'assessment', 'interview', 'selected', 'rejected'],
  shortlisted: ['assessment', 'interview', 'selected', 'rejected'],
  assessment: ['interview', 'selected', 'rejected'],
  interview: ['selected', 'rejected'],
  selected: [],
  rejected: [],
  withdrawn: [],
};

export const STUDENT_WITHDRAWABLE_STATUSES: ApplicationStatus[] = [
  'applied',
  'shortlisted',
  'assessment',
  'interview',
];

export function canTransitionApplicationStatus(
  fromStatus: ApplicationStatus,
  toStatus: ApplicationStatus,
  actorRole: AppRole
): boolean {
  if (fromStatus === toStatus) return false;
  if (actorRole === 'student') {
    return toStatus === 'withdrawn' && STUDENT_WITHDRAWABLE_STATUSES.includes(fromStatus);
  }
  if (actorRole === 'placement_officer') {
    return OFFICER_ALLOWED_TRANSITIONS[fromStatus].includes(toStatus);
  }
  return false;
}
