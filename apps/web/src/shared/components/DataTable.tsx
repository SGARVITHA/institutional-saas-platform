import type { ReactNode } from 'react';
import { cn } from '../utils/cn';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'right';
  render: (row: T) => ReactNode;
}

export interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  rows: T[];
  getRowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  selectable?: boolean;
  selectedKeys?: string[];
  onToggleRow?: (key: string) => void;
  emptyMessage?: string;
  className?: string;
}

export function DataTable<T>({
  columns,
  rows,
  getRowKey,
  onRowClick,
  selectable = false,
  selectedKeys = [],
  onToggleRow,
  emptyMessage = 'No records found.',
  className,
}: DataTableProps<T>) {
  if (rows.length === 0) {
    return (
      <div className="py-8 text-center text-[14px] text-text-2 border border-border rounded-(--radius-control) bg-surface">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className={cn('w-full overflow-x-auto', className)}>
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-border bg-surface-2">
            {selectable && <th className="py-2.5 px-3 w-10" aria-label="Select row" />}
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                className={cn(
                  'py-2.5 px-3 text-[12px] font-medium text-text-2 whitespace-nowrap',
                  col.align === 'right' && 'text-right'
                )}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-divider">
          {rows.map((row) => {
            const key = getRowKey(row);
            const isSelected = selectedKeys.includes(key);
            return (
              <tr
                key={key}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={cn(
                  'transition-colors duration-150 ease-out',
                  onRowClick && 'cursor-pointer hover:bg-ivory',
                  isSelected && 'bg-champagne-100/50'
                )}
              >
                {selectable && (
                  <td className="py-3 px-3">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => onToggleRow?.(key)}
                      aria-label={`Select row ${key}`}
                      className="h-4 w-4 rounded-sm border border-input-border accent-terracotta-600 cursor-pointer"
                    />
                  </td>
                )}
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={cn(
                      'py-3 px-3 text-[13px] text-text align-middle',
                      col.align === 'right' && 'text-right'
                    )}
                  >
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
