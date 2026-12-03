import { useInfiniteQuery, useMutation } from '@tanstack/react-query';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Download,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { exportMovementsCsv, listMovements } from '../../api/endpoints/movements';
import type { MovementType } from '../../api/types';
import { useAuth } from '../../auth/authContextStore';
import { EmptyState } from '../../components/EmptyState';
import { KeysetLoadMore } from '../../components/KeysetLoadMore';
import { TableSkeleton } from '../../components/LoadingSkeleton';
import { ProblemBanner } from '../../components/ProblemBanner';
import { StatusBadge, type BadgeTone } from '../../components/StatusBadge';
import { COPY } from '../../copy/id';
import { triggerBlobDownload } from '../../utils/download';
import { formatDateTime, formatSignedDelta } from '../../utils/format';
import { useRecordStock } from './recordStockStore';

const MOVEMENT_TONE: Record<MovementType, BadgeTone> = {
  IN: 'emerald',
  OUT: 'rose',
  ADJUSTMENT: 'slate',
};

type TypeFilter = 'ALL' | MovementType;

function localDateStartToUtcIso(dateStr: string): string {
  return new Date(`${dateStr}T00:00:00+07:00`).toISOString();
}

function localDateEndToUtcIso(dateStr: string): string {
  return new Date(`${dateStr}T23:59:59+07:00`).toISOString();
}

function sanitizeReference(ref: string): string {
  if (!ref || ref.startsWith('SEED-')) return '—';
  return ref;
}

export function MovementsPage() {
  const { hasRole } = useAuth();
  const canCorrect = hasRole('ADMIN', 'STAFF');
  const { openRecordStock } = useRecordStock();

  const [searchParams] = useSearchParams();
  const itemIdQueryParam = Number(searchParams.get('itemId'));
  const activeItemId =
    Number.isInteger(itemIdQueryParam) && itemIdQueryParam > 0 ? itemIdQueryParam : undefined;

  const [typeFilter, setTypeFilter] = useState<TypeFilter>('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedRowId, setExpandedRowId] = useState<number | null>(null);

  const typeParam = typeFilter === 'ALL' ? undefined : typeFilter;
  const fromParam = fromDate ? localDateStartToUtcIso(fromDate) : undefined;
  const toParam = toDate ? localDateEndToUtcIso(toDate) : undefined;

  const hasFilters =
    typeFilter !== 'ALL' || fromDate !== '' || toDate !== '' || searchQuery.trim() !== '';

  const movementsQuery = useInfiniteQuery({
    queryKey: ['movements', { type: typeParam, from: fromParam, to: toParam }],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      listMovements({
        type: typeParam,
        from: fromParam,
        to: toParam,
        cursor: pageParam,
        limit: 25,
      }),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });

  const exportCsvMutation = useMutation({
    mutationFn: () =>
      exportMovementsCsv({
        itemId: activeItemId,
        type: typeParam,
        from: fromParam,
        to: toParam,
      }),
    onSuccess: (response) => {
      triggerBlobDownload(response.data, 'takar-movements.csv', response.headers);
    },
  });

  const allMovements = movementsQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const normalizedSearch = searchQuery.trim().toLowerCase();
  const movements = normalizedSearch
    ? allMovements.filter(
        (m) =>
          m.sku.toLowerCase().includes(normalizedSearch) ||
          m.reason.toLowerCase().includes(normalizedSearch) ||
          m.actor.toLowerCase().includes(normalizedSearch),
      )
    : allMovements;

  return (
    <div className="space-y-4">
      <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-4">
        <div
          role="group"
          aria-label={COPY.movements.filterTypeLabel}
          className="flex flex-wrap items-center gap-1.5"
        >
          {(
            [
              { key: 'ALL', label: COPY.movements.filterAllTypes },
              { key: 'IN', label: COPY.movementTypes.IN },
              { key: 'OUT', label: COPY.movementTypes.OUT },
              { key: 'ADJUSTMENT', label: COPY.movementTypes.ADJUSTMENT },
            ] as const
          ).map((option) => (
            <button
              key={option.key}
              type="button"
              onClick={() => {
                setTypeFilter(option.key);
              }}
              aria-pressed={typeFilter === option.key}
              className={`min-h-9 rounded-full border px-3.5 py-1 text-xs font-medium transition-colors ${
                typeFilter === option.key
                  ? 'border-teal-700 bg-teal-50 text-teal-800'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div className="relative min-w-52 flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => {
                setSearchQuery(event.target.value);
              }}
              placeholder={COPY.movements.filterSearchPlaceholder}
              aria-label={COPY.movements.filterSearchAria}
              className="block min-h-10 w-full rounded-md border border-slate-300 bg-white py-1.5 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="movements-from" className="block text-xs font-medium text-slate-600">
              {COPY.movements.filterFromLabel}
            </label>
            <input
              id="movements-from"
              type="date"
              value={fromDate}
              onChange={(event) => {
                setFromDate(event.target.value);
              }}
              className="mt-1 block min-h-10 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 tabular-nums focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="movements-to" className="block text-xs font-medium text-slate-600">
              {COPY.movements.filterToLabel}
            </label>
            <input
              id="movements-to"
              type="date"
              value={toDate}
              onChange={(event) => {
                setToDate(event.target.value);
              }}
              className="mt-1 block min-h-10 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 tabular-nums focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none"
            />
          </div>

          {hasFilters ? (
            <button
              type="button"
              onClick={() => {
                setTypeFilter('ALL');
                setFromDate('');
                setToDate('');
                setSearchQuery('');
              }}
              className="inline-flex min-h-10 items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>{COPY.common.clearFilters}</span>
            </button>
          ) : null}

          <button
            type="button"
            disabled={exportCsvMutation.isPending}
            onClick={() => {
              exportCsvMutation.mutate();
            }}
            className="ml-auto inline-flex min-h-10 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Download className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>{exportCsvMutation.isPending ? 'Exporting...' : 'Export CSV'}</span>
          </button>
        </div>
      </div>

      <ProblemBanner error={movementsQuery.error ?? exportCsvMutation.error} />

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        {movementsQuery.isLoading ? (
          <TableSkeleton rows={6} columns={7} />
        ) : movements.length === 0 ? (
          <div className="p-4">
            <EmptyState
              icon={ArrowLeftRight}
              title={COPY.movements.emptyTitle}
              description={COPY.movements.emptyDesc}
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-xs font-medium text-slate-500">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 text-left">
                      {COPY.table.time}
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-left">
                      {COPY.table.item}
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-left">
                      {COPY.table.type}
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-right">
                      {COPY.table.delta}
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-right">
                      {COPY.table.balance}
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-left">
                      {COPY.table.actor}
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-left">
                      {COPY.table.reason}
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-right">
                      {COPY.table.action}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {movements.map((movement) => {
                    const TypeIcon =
                      movement.type === 'IN'
                        ? ArrowDownLeft
                        : movement.type === 'OUT'
                          ? ArrowUpRight
                          : SlidersHorizontal;
                    const isExpanded = expandedRowId === movement.id;
                    const cleanRef = sanitizeReference(movement.reference);

                    return (
                      <tr key={movement.id} className="hover:bg-slate-50/80">
                        <td className="whitespace-nowrap px-4 py-2.5 text-xs text-slate-600 tabular-nums">
                          {formatDateTime(movement.createdAt)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs font-medium">
                          <Link
                            to={`/items/${movement.itemId}`}
                            className="text-teal-700 hover:text-teal-900 hover:underline"
                          >
                            {movement.sku}
                          </Link>
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5">
                          <StatusBadge tone={MOVEMENT_TONE[movement.type]}>
                            <TypeIcon className="h-3 w-3 shrink-0" strokeWidth={2} />
                            <span>{COPY.movementTypes[movement.type]}</span>
                          </StatusBadge>
                        </td>
                        <td
                          className={`whitespace-nowrap px-4 py-2.5 text-right font-medium tabular-nums ${
                            movement.delta >= 0 ? 'text-emerald-600' : 'text-rose-600'
                          }`}
                        >
                          {formatSignedDelta(movement.delta)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-right text-slate-900 tabular-nums">
                          {movement.balanceAfter}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-xs text-slate-700">
                          {movement.actor}
                        </td>
                        <td className="max-w-xs px-4 py-2.5 text-xs text-slate-600">
                          <p className="truncate">{movement.reason || '—'}</p>
                          {isExpanded ? (
                            <p className="mt-1 font-mono text-[11px] text-slate-500">
                              {COPY.table.reference}: {cleanRef}
                            </p>
                          ) : null}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setExpandedRowId((prev) =>
                                  prev === movement.id ? null : movement.id,
                                );
                              }}
                              className="min-h-8 rounded border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                            >
                              {isExpanded ? COPY.movements.hideRefDetail : COPY.movements.showRefDetail}
                            </button>

                            {canCorrect ? (
                              <button
                                type="button"
                                onClick={() => {
                                  openRecordStock({
                                    itemId: movement.itemId,
                                    initialType: 'ADJUSTMENT',
                                    correctionOfId: movement.id,
                                  });
                                }}
                                className="min-h-8 rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                              >
                                {COPY.movements.correctionAction}
                              </button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <KeysetLoadMore
              hasNextPage={movementsQuery.hasNextPage}
              isFetchingNextPage={movementsQuery.isFetchingNextPage}
              onLoadMore={() => {
                void movementsQuery.fetchNextPage();
              }}
              itemCount={movements.length}
            />
          </>
        )}
      </div>
    </div>
  );
}
