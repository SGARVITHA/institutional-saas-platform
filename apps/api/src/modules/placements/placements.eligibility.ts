export interface StudentAcademicRecord {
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

export interface EligibilityResult {
  eligible: boolean;
  reasons: string[];
  details: EligibilityCheckDetail[];
}

export function evaluateEligibility(
  student: StudentAcademicRecord,
  rule: EligibilityRuleRecord,
  isAlreadyPlaced: boolean
): EligibilityResult {
  const details: EligibilityCheckDetail[] = [];

  details.push({
    criterion: 'Minimum CGPA',
    passed: student.cgpa >= rule.minCgpa,
    expected: `>= ${rule.minCgpa.toFixed(2)}`,
    actual: student.cgpa.toFixed(2),
  });

  details.push({
    criterion: 'Active Backlogs',
    passed: student.activeBacklogs <= rule.maxActiveBacklogs,
    expected: `<= ${rule.maxActiveBacklogs}`,
    actual: String(student.activeBacklogs),
  });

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

  if (rule.allowedGraduationYears.length > 0) {
    details.push({
      criterion: 'Graduation Year',
      passed: rule.allowedGraduationYears.includes(student.graduationYear),
      expected: rule.allowedGraduationYears.join(', '),
      actual: String(student.graduationYear),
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
      passed: !isAlreadyPlaced,
      expected: 'Not yet placed',
      actual: isAlreadyPlaced ? 'Already placed' : 'Unplaced',
    });
  }

  const failed = details.filter((d) => !d.passed);
  return {
    eligible: failed.length === 0,
    reasons: failed.map((d) => `${d.criterion}: expected ${d.expected}, got ${d.actual}`),
    details,
  };
}
