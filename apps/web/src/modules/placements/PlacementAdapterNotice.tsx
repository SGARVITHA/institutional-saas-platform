import { Info } from 'lucide-react';
import type { AcademicDataSource } from './placementsApi';
import { isPrototypeSession } from './prototypeStore';

export function PlacementAdapterNotice({ source }: { source: AcademicDataSource }) {
  if (isPrototypeSession() || source === 'academic_module') return null;

  return (
    <div
      role="note"
      className="rounded-(--radius-control) border border-champagne-200 bg-champagne-100 px-4 py-3 flex items-start gap-3 text-[13px] text-text"
    >
      <Info className="h-4 w-4 text-warning shrink-0 mt-0.5" aria-hidden="true" />
      <div>
        <span className="font-semibold">Temporary Academic Adapter Active:</span> Student
        identities come from your live institution directory, while academic fields (department,
        program, batch, CGPA, and backlogs) are currently supplied by a deterministic adapter
        until the institutional academic module tables are connected.
      </div>
    </div>
  );
}
