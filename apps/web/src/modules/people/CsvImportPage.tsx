import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Download, Upload } from 'lucide-react';
import { Badge } from '../../shared/components/Badge';
import { Button } from '../../shared/components/Button';
import { Card } from '../../shared/components/Card';
import { PageHeader } from '../../shared/components/PageHeader';
import {
  buildErrorReportCsv,
  CSV_TEMPLATE,
  downloadCsvFile,
  parsePeopleCsv,
  type ParsedCsvRow,
} from './csvUtils';
import {
  importPeopleCsv,
  previewPeopleCsv,
  type CsvPreviewResponse,
} from './peopleApi';

export function CsvImportPage() {
  const [parsedRows, setParsedRows] = useState<ParsedCsvRow[]>([]);
  const [preview, setPreview] = useState<CsvPreviewResponse | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<{ count: number } | null>(null);

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setParseError(null);
    setImportResult(null);
    setPreview(null);

    try {
      const text = await file.text();
      const rows = parsePeopleCsv(text);
      if (rows.length === 0) {
        setParseError('The CSV file is empty or has no data rows.');
        return;
      }
      setParsedRows(rows);
      setLoadingPreview(true);
      const result = await previewPeopleCsv(rows);
      setPreview(result);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Failed to parse or preview CSV.');
    } finally {
      setLoadingPreview(false);
    }
  }

  async function handleConfirmImport() {
    if (!preview || preview.summary.invalid > 0) return;
    setImporting(true);
    setParseError(null);
    try {
      const res = await importPeopleCsv(parsedRows);
      setImportResult({ count: res.count });
      setPreview(null);
      setParsedRows([]);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Import failed.');
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Import people from CSV"
        subtitle="Upload a CSV with email, fullName, and role columns to create institution memberships."
        actions={
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => downloadCsvFile('campusops-people-template.csv', CSV_TEMPLATE)}
            >
              <Download className="w-4 h-4 mr-2" aria-hidden="true" />
              Download template
            </Button>
            <Link
              to="/admin/people"
              className="inline-flex items-center gap-2 h-10 px-4 rounded-[8px] border border-input-border bg-surface text-text hover:bg-surface-2 text-[14px] font-medium"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              Back to people
            </Link>
          </div>
        }
      />

      {parseError && (
        <div
          role="alert"
          className="rounded-[12px] bg-[#FFEDEA] border border-[#93000A]/30 p-4 text-[14px] text-[#410002]"
        >
          {parseError}
        </div>
      )}

      {importResult && (
        <div
          role="status"
          className="rounded-[12px] bg-[#EFF5C8] border border-[#444A29]/30 p-4 flex items-center gap-3 text-[14px] text-[#191E03]"
        >
          <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
          <span>
            Successfully created <strong>{importResult.count}</strong> institution{' '}
            {importResult.count === 1 ? 'membership' : 'memberships'}.
          </span>
        </div>
      )}

      <Card>
        <div className="p-6 flex flex-col gap-4">
          <label
            htmlFor="csv-file-input"
            className="flex flex-col items-center justify-center gap-2 rounded-[12px] border-2 border-dashed border-input-border bg-surface-2 p-8 cursor-pointer hover:border-terracotta-600 transition-colors"
          >
            <Upload className="w-6 h-6 text-terracotta-600" aria-hidden="true" />
            <span className="text-[14px] font-medium text-text">
              Choose a CSV file to validate
            </span>
            <span className="text-[12px] text-text-2">
              Required columns: email, fullName, role
            </span>
            <input
              id="csv-file-input"
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileChange}
              className="sr-only"
            />
          </label>

          {loadingPreview && (
            <p className="text-[14px] text-text-2">Validating rows against institution rules...</p>
          )}
        </div>
      </Card>

      {preview && (
        <Card>
          <div className="p-6 flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <Badge variant="neutral">Total: {preview.summary.total}</Badge>
                <Badge variant="success">Valid: {preview.summary.valid}</Badge>
                <Badge variant={preview.summary.invalid > 0 ? 'danger' : 'neutral'}>
                  Invalid: {preview.summary.invalid}
                </Badge>
              </div>

              <div className="flex items-center gap-3">
                {preview.summary.invalid > 0 && (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() =>
                      downloadCsvFile(
                        'campusops-import-errors.csv',
                        buildErrorReportCsv(preview.rows)
                      )
                    }
                  >
                    <Download className="w-4 h-4 mr-2" aria-hidden="true" />
                    Download error report
                  </Button>
                )}
                <Button
                  type="button"
                  disabled={preview.summary.invalid > 0 || preview.summary.valid === 0 || importing}
                  onClick={handleConfirmImport}
                >
                  {importing
                    ? 'Importing...'
                    : `Confirm & import ${preview.summary.valid} members`}
                </Button>
              </div>
            </div>

            <div className="overflow-x-auto border border-border rounded-[8px]">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead className="bg-surface-2 border-b border-border text-[12px] font-medium text-text-2">
                  <tr>
                    <th className="px-4 py-2.5">Row</th>
                    <th className="px-4 py-2.5">Email</th>
                    <th className="px-4 py-2.5">Full Name</th>
                    <th className="px-4 py-2.5">Role</th>
                    <th className="px-4 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {preview.rows.map((row) => (
                    <tr key={row.rowNumber} className="bg-surface">
                      <td className="px-4 py-2.5 num text-text-2">{row.rowNumber}</td>
                      <td className="px-4 py-2.5 text-text">{row.email || '—'}</td>
                      <td className="px-4 py-2.5 text-text">{row.fullName || '—'}</td>
                      <td className="px-4 py-2.5 text-text">{row.role || '—'}</td>
                      <td className="px-4 py-2.5">
                        {row.valid ? (
                          <Badge variant="success">Valid</Badge>
                        ) : (
                          <span className="text-[#93000A] font-medium">
                            {row.errors.join(' ')}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
