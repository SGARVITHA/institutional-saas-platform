export interface ParsedCsvRow {
  email: string;
  fullName: string;
  role: string;
}

export interface CsvPreviewRow {
  rowNumber: number;
  email: string;
  fullName: string;
  role: string;
  valid: boolean;
  errors: string[];
}

export const CSV_TEMPLATE = [
  'email,fullName,role',
  'student1@college.edu,Aarav Sharma,student',
  'faculty1@college.edu,Dr. Meera Iyer,faculty',
  'hod1@college.edu,Prof. Rajesh Nair,hod',
  'placement1@college.edu,Anita Menon,placement_officer',
].join('\n');

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parsePeopleCsv(text: string): ParsedCsvRow[] {
  const lines = text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    return [];
  }

  const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  const emailIdx = headers.indexOf('email');
  const nameIdx = headers.findIndex((h) => h === 'fullname' || h === 'full_name' || h === 'name');
  const roleIdx = headers.indexOf('role');

  if (emailIdx === -1 || nameIdx === -1 || roleIdx === -1) {
    throw new Error('CSV must include "email", "fullName", and "role" columns.');
  }

  return lines.slice(1).map((line) => {
    const cols = splitCsvLine(line);
    return {
      email: cols[emailIdx] ?? '',
      fullName: cols[nameIdx] ?? '',
      role: cols[roleIdx] ?? '',
    };
  });
}

function escapeCsvCell(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function buildErrorReportCsv(rows: CsvPreviewRow[]): string {
  const header = 'rowNumber,email,fullName,role,errors';
  const body = rows
    .filter((r) => !r.valid)
    .map((r) =>
      [
        String(r.rowNumber),
        escapeCsvCell(r.email),
        escapeCsvCell(r.fullName),
        escapeCsvCell(r.role),
        escapeCsvCell(r.errors.join('; ')),
      ].join(',')
    );
  return [header, ...body].join('\n');
}

export function downloadCsvFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
