import { describe, expect, it } from 'vitest';
import { buildErrorReportCsv, parsePeopleCsv } from '../csvUtils';

describe('csvUtils', () => {
  it('parses valid CSV rows with email, fullName, role', () => {
    const csv = [
      'email,fullName,role',
      'a@college.edu,Aarav Sharma,student',
      '"b@college.edu","Dr. Meera, Iyer",faculty',
    ].join('\n');

    const rows = parsePeopleCsv(csv);
    expect(rows).toEqual([
      { email: 'a@college.edu', fullName: 'Aarav Sharma', role: 'student' },
      { email: 'b@college.edu', fullName: 'Dr. Meera, Iyer', role: 'faculty' },
    ]);
  });

  it('builds an error report CSV for invalid rows', () => {
    const report = buildErrorReportCsv([
      {
        rowNumber: 1,
        email: 'ok@college.edu',
        fullName: 'Ok',
        role: 'student',
        valid: true,
        errors: [],
      },
      {
        rowNumber: 2,
        email: 'bad@gmail.com',
        fullName: 'Bad',
        role: 'student',
        valid: false,
        errors: ['Domain not allowed'],
      },
    ]);

    expect(report).toContain('rowNumber,email,fullName,role,errors');
    expect(report).toContain('2,bad@gmail.com,Bad,student,Domain not allowed');
    expect(report).not.toContain('ok@college.edu');
  });
});
