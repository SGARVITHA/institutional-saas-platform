import { Card } from '../../shared/components/Card';
import { DataTable } from '../../shared/components/DataTable';
import { PageHeader } from '../../shared/components/PageHeader';
import { useApi } from '../../shared/useApi';

interface Row {
  courseId: string;
  subjectName: string;
  present: number;
  absent: number;
  onDuty: number;
  total: number;
  percentage: number | null;
  minPercentage: number;
  shortage: boolean;
}

export function StudentAttendancePage() {
  const { data, error, loading } = useApi<Row[]>('/my-attendance');
  const short = data?.filter((r) => r.shortage) ?? [];

  return (
    <>
      <PageHeader title="My Attendance" subtitle="On Duty counts as attended." />
      {loading && <p className="text-[14px] text-text-2">Loading…</p>}
      {error && <p role="alert" className="text-[14px] text-text">{error}</p>}
      {short.length > 0 && (
        <Card variant="tinted" className="mb-4 border-danger" role="alert">
          <h2 className="text-[16px] font-semibold text-text">Attendance shortage</h2>
          {short.map((r) => (
            <p key={r.courseId} className="text-[14px] text-text">
              {r.subjectName}: {r.percentage}% (minimum {r.minPercentage}%)
            </p>
          ))}
        </Card>
      )}
      {data && (
        <DataTable
          rows={data}
          getRowKey={(r) => r.courseId}
          emptyMessage="You are not enrolled in any course yet."
          columns={[
            { key: 's', header: 'Subject', render: (r) => r.subjectName },
            { key: 'p', header: 'Present', align: 'right', render: (r) => r.present },
            { key: 'a', header: 'Absent', align: 'right', render: (r) => r.absent },
            { key: 'od', header: 'OD', align: 'right', render: (r) => r.onDuty },
            { key: 't', header: 'Total', align: 'right', render: (r) => r.total },
            { key: 'pc', header: 'Attendance', align: 'right', render: (r) => (r.percentage === null ? '—' : `${r.percentage}%`) },
            { key: 'st', header: 'Status', render: (r) => (r.shortage ? 'Shortage' : r.total ? 'OK' : 'No sessions') },
          ]}
        />
      )}
    </>
  );
}
