import { COPY } from '../copy/id';

interface TableSkeletonProps {
  rows?: number;
  columns?: number;
}

export function TableSkeleton({ rows = 5, columns = 5 }: TableSkeletonProps) {
  return (
    <div role="status" aria-label={COPY.common.loading} className="divide-y divide-slate-200">
      <div className="bg-slate-50 px-4 py-3">
        <div className="h-3 w-32 rounded bg-slate-200" />
      </div>
      {Array.from({ length: rows }, (_, rowIndex) => (
        <div
          key={rowIndex}
          className="grid gap-4 px-4 py-3.5"
          style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: columns }, (_, colIndex) => (
            <div key={colIndex} className="h-3.5 rounded bg-slate-100" />
          ))}
        </div>
      ))}
      <span className="sr-only">{COPY.common.loading}</span>
    </div>
  );
}
