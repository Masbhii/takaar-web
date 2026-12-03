import { COPY } from '../../copy/id';

interface SheetPositionGridProps {
  startPosition: number;
  totalLabels: number;
  onSelectPosition: (position: number) => void;
}

const SHEET_SLOTS = 24;

export function SheetPositionGrid({
  startPosition,
  totalLabels,
  onSelectPosition,
}: SheetPositionGridProps) {
  const printedEnd = Math.min(SHEET_SLOTS, startPosition + totalLabels);
  const totalPages = totalLabels > 0 ? Math.ceil((startPosition + totalLabels) / SHEET_SLOTS) : 0;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-semibold tracking-wide text-slate-700 uppercase">
            {COPY.labels.gridTitle}
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            {COPY.labels.gridDesc}{' '}
            <span className="font-medium text-slate-900">
              {COPY.labels.gridCurrentPosition(startPosition)}
            </span>
          </p>
        </div>

        {totalPages > 0 ? (
          <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700 tabular-nums">
            {COPY.labels.gridPages(totalPages)}
          </span>
        ) : null}
      </div>

      <div
        role="group"
        aria-label={COPY.labels.gridAria}
        className="grid grid-cols-3 gap-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3"
      >
        {Array.from({ length: SHEET_SLOTS }, (_, index) => {
          const isSkipped = index < startPosition;
          const isStart = index === startPosition;
          const isPrinted = totalLabels > 0 && index >= startPosition && index < printedEnd;

          const slotClass = isSkipped
            ? 'border-slate-200 bg-slate-100 text-slate-400 hover:border-slate-300'
            : isStart
              ? 'border-teal-700 bg-teal-700 text-white font-semibold'
              : isPrinted
                ? 'border-teal-300 bg-teal-50 text-teal-800 hover:border-teal-400'
                : 'border-slate-200 bg-white text-slate-500 hover:border-teal-400 hover:text-slate-900';

          return (
            <button
              key={index}
              type="button"
              onClick={() => {
                onSelectPosition(index);
              }}
              aria-pressed={isStart}
              aria-label={COPY.labels.gridSlotAria(index + 1, index)}
              className={`flex min-h-10 items-center justify-between rounded border px-2 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-700 ${slotClass}`}
            >
              <span className="font-mono tabular-nums">{index + 1}</span>
              <span className="text-[10px]">
                {isSkipped
                  ? COPY.labels.gridBadgeSkip
                  : isStart
                    ? COPY.labels.gridBadgeStart
                    : isPrinted
                      ? COPY.labels.gridBadgeLabel
                      : ''}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm border border-slate-300 bg-slate-100" />
          {COPY.labels.gridLegendSkipped}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-teal-700" />
          {COPY.labels.gridLegendStart}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm border border-teal-300 bg-teal-50" />
          {COPY.labels.gridLegendPrinted}
        </span>
      </div>
    </div>
  );
}
