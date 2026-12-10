import { ApiError } from '../../core/errors.js';

export interface Department {
  id: string;
  tenant_id: string;
  name: string;
  code: string;
  hod_user_id: string | null;
  created_at: string;
}

export interface Program {
  id: string;
  tenant_id: string;
  department_id: string;
  name: string;
  degree_type: string;
  duration_years: number;
}

export interface Batch {
  id: string;
  tenant_id: string;
  program_id: string;
  name: string;
  academic_year: string;
  semester: number;
  section: string;
}

export interface Course {
  id: string;
  tenant_id: string;
  department_id: string;
  code: string;
  title: string;
  semester: number;
  credits: number;
}

export interface StudentEnrollment {
  id: string;
  tenant_id: string;
  student_user_id: string;
  batch_id: string;
  roll_number: string;
  cgpa: number | null;
  created_at: string;
}

export interface AcademicTerm {
  id: string;
  tenant_id: string;
  name: string;
  start_date: string;
  end_date: string;
  is_active: boolean;
  created_at: string;
}

export interface Holiday {
  id: string;
  tenant_id: string;
  term_id: string;
  holiday_date: string;
  title: string;
}

export function mapDatabaseError(error: {
  code?: string;
  message: string;
  details?: string;
}): ApiError {
  const details = error.details ? { details: error.details } : {};
  switch (error.code) {
    case '23505':
      return new ApiError(409, 'CONFLICT', error.message, details);
    case '23503':
      return new ApiError(400, 'FOREIGN_KEY_VIOLATION', error.message, details);
    case '23514':
      return new ApiError(400, 'CHECK_VIOLATION', error.message, details);
    case '42501':
      return new ApiError(403, 'FORBIDDEN', 'Access denied by row-level security policy.');
    case 'PGRST116':
      return new ApiError(404, 'NOT_FOUND', 'Requested resource was not found.');
    default:
      return new ApiError(500, 'DATABASE_ERROR', error.message, details);
  }
}
