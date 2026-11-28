import { useInfiniteQuery } from '@tanstack/react-query';
import { ArrowLeftRight, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { listMovements } from '../../api/endpoints/movements';
import type { MovementType } from '../../api/types';
import { EmptyState } from '../../components/EmptyState';
import { KeysetLoadMore } from '../../components/KeysetLoadMore';
import { TableSkeleton } from '../../components/LoadingSkeleton';
import { ProblemBanner } from '../../components/ProblemBanner';
import { StatusBadge, type BadgeTone } from '../../components/StatusBadge';
import { formatDateTime, formatSignedDelta } from '../../utils/format';

const MOVEMENT_TONE: Record<MovementType, BadgeTone> = {
  IN: 'emerald',
  OUT: 'rose',
  ADJUSTMENT: 'indigo',
};

type TypeFilter = 'ALL' | MovementType;

export function MovementsPage() {
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const typeParam = typeFilter === 'ALL' ? undefined : typeFilter;
  const fromParam = fromDate ? `${fromDate}T00:00:00Z` : undefined;
  const toParam = toDate ? `${toDate}T23:59:59Z` : undefined;

  const hasFilters = typeFilter !== 'ALL' || fromDate !== '' || toDate !== '';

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

  const movements = movementsQuery.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 bg-white p-4">
        <div>
          <label htmlFor="movements-type" className="block text-xs font-medium text-slate-600">
            Type
          </label>
          <select
            id="movements-type"
            value={typeFilter}
            onChange={(event) => {
              setTypeFilter(event.target.value as TypeFilter);
            }}
            className="mt-1 block rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/20 focus:outline-none"
          >
            <option value="ALL">All types</option>
            <option value="IN">IN</option>
            <option value="OUT">OUT</option>
            <option value="ADJUSTMENT">ADJUSTMENT</option>
          </select>
        </div>

        <div>
          <label htmlFor="movements-from" className="block text-xs font-medium text-slate-600">
            From (UTC)
          </label>
          <input
            id="movements-from"
            type="date"
            value={fromDate}
            onChange={(event) => {
              setFromDate(event.target.value);
            }}
            className="mt-1 block rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 tabular-nums focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/20 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="movements-to" className="block text-xs font-medium text-slate-600">
            To (UTC)
          </label>
          <input
            id="movements-to"
            type="date"
            value={toDate}
            onChange={(event) => {
              setToDate(event.target.value);
            }}
            className="mt-1 block rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 tabular-nums focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/20 focus:outline-none"
          />
        </div>

        {hasFilters ? (
          <button
            type="button"
            onClick={() => {
              setTypeFilter('ALL');
              setFromDate('');
              setToDate('');
            }}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Clear filters</span>
          </button>
        ) : null}
      </div>

      <ProblemBanner error={movementsQuery.error} />

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        {movementsQuery.isLoading ? (
          <TableSkeleton rows={6} columns={7} />
        ) : movements.length === 0 ? (
          <div className="p-4">
            <EmptyState
              icon={ArrowLeftRight}
              title="No stock movements found"
              description="No ledger entries match the current filters."
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-xs font-medium text-slate-500">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 text-left">
                      Timestamp
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-left">
                      SKU
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-left">
                      Type
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-right">
                      Delta
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-right">
                      Balance
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-left">
                      Actor
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-left">
                      Reference
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-left">
                      Reason
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {movements.map((movement) => (
                    <tr key={movement.id} className="hover:bg-slate-50/80">
                      <td className="whitespace-nowrap px-4 py-2.5 text-xs text-slate-600 tabular-nums">
                        {formatDateTime(movement.createdAt)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs font-medium">
                        <Link
                          to={`/items/${movement.itemId}`}
                          className="text-indigo-600 hover:text-indigo-800 hover:underline"
                        >
                          {movement.sku}
                        </Link>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        <StatusBadge tone={MOVEMENT_TONE[movement.type]}>
                          {movement.type}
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
                      <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-slate-600">
                        {movement.reference || '—'}
                      </td>
                      <td className="max-w-xs truncate px-4 py-2.5 text-xs text-slate-600">
                        {movement.reason || '—'}
                      </td>
                    </tr>
                  ))}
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
