import { useInfiniteQuery, useMutation } from '@tanstack/react-query';
import { ArrowDownLeft, ArrowUpRight, Barcode, Download, Package, Plus, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { exportItemsCsv, listItems } from '../../api/endpoints/items';
import { useAuth } from '../../auth/authContextStore';
import { EmptyState } from '../../components/EmptyState';
import { HelpPopover } from '../../components/HelpPopover';
import { KeysetLoadMore } from '../../components/KeysetLoadMore';
import { TableSkeleton } from '../../components/LoadingSkeleton';
import { ProblemBanner } from '../../components/ProblemBanner';
import { StockStatus } from '../../components/StockStatus';
import { COPY } from '../../copy/id';
import { triggerBlobDownload } from '../../utils/download';
import { useRecordStock } from '../movements/recordStockStore';
import { ItemFormModal } from './ItemFormModal';

type ItemFilterChip = 'all' | 'safe' | 'low' | 'inactive';

function getStockBarPercent(quantity: number, reorderLevel: number): number {
  if (reorderLevel <= 0) return quantity > 0 ? 100 : 0;
  const target = reorderLevel * 2;
  return Math.max(0, Math.min(100, Math.round((quantity / target) * 100)));
}

export function ItemsPage() {
  const { hasRole } = useAuth();
  const isAdmin = hasRole('ADMIN');
  const canWriteStock = hasRole('ADMIN', 'STAFF');
  const { openRecordStock } = useRecordStock();

  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [filterChip, setFilterChip] = useState<ItemFilterChip>('all');
  const [createOpen, setCreateOpen] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
    }, 250);
    return () => {
      window.clearTimeout(timer);
    };
  }, [searchInput]);

  const activeParam =
    filterChip === 'inactive' ? false : filterChip === 'safe' ? true : undefined;
  const lowStockParam = filterChip === 'low' ? true : undefined;

  const itemsQuery = useInfiniteQuery({
    queryKey: ['items', { q: debouncedQuery, active: activeParam, lowStock: lowStockParam }],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      listItems({
        q: debouncedQuery || undefined,
        active: activeParam,
        lowStock: lowStockParam,
        cursor: pageParam,
        limit: 25,
      }),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });

  const exportCsvMutation = useMutation({
    mutationFn: () =>
      exportItemsCsv({
        q: debouncedQuery || undefined,
        active: activeParam,
        lowStock: lowStockParam,
      }),
    onSuccess: (response) => {
      triggerBlobDownload(response.data, 'takar-items.csv', response.headers);
    },
  });

  const rawItems = itemsQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const items =
    filterChip === 'safe'
      ? rawItems.filter((item) => item.active && !item.lowStock && item.quantity > 0)
      : rawItems;

  return (
    <div className="space-y-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-sm">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchInput}
            onChange={(event) => {
              setSearchInput(event.target.value);
            }}
            placeholder={COPY.items.searchPlaceholder}
            aria-label={COPY.items.searchAria}
            className="block min-h-11 w-full rounded-md border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={exportCsvMutation.isPending}
            onClick={() => {
              exportCsvMutation.mutate();
            }}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Download className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            <span>{exportCsvMutation.isPending ? 'Exporting...' : 'Export CSV'}</span>
          </button>

          {isAdmin ? (
            <button
              type="button"
              onClick={() => {
                setCreateOpen(true);
              }}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-md bg-teal-700 px-3.5 py-2 text-sm font-medium text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
            >
              <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>{COPY.items.newItem}</span>
            </button>
          ) : null}
        </div>
      </div>

      <div
        role="group"
        aria-label={COPY.items.filterGroupAria}
        className="flex flex-wrap items-center gap-2"
      >
        {(
          [
            { key: 'all', label: COPY.items.filterAll },
            { key: 'safe', label: COPY.items.filterSafe },
            { key: 'low', label: COPY.items.filterLowStock },
            { key: 'inactive', label: COPY.items.filterInactive },
          ] as const
        ).map((option) => (
          <button
            key={option.key}
            type="button"
            onClick={() => {
              setFilterChip(option.key);
            }}
            aria-pressed={filterChip === option.key}
            className={`min-h-10 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
              filterChip === option.key
                ? 'border-teal-700 bg-teal-50 text-teal-800'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>

      <ProblemBanner error={itemsQuery.error ?? exportCsvMutation.error} />

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        {itemsQuery.isLoading ? (
          <TableSkeleton rows={6} columns={6} />
        ) : items.length === 0 ? (
          <div className="p-4">
            <EmptyState
              icon={Package}
              title={COPY.items.emptyTitle}
              description={COPY.items.emptyDesc}
              action={
                isAdmin ? (
                  <button
                    type="button"
                    onClick={() => {
                      setCreateOpen(true);
                    }}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-md bg-teal-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-teal-800"
                  >
                    <Plus className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>{COPY.items.newItem}</span>
                  </button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <>
            <ul className="divide-y divide-slate-200 md:hidden">
              {items.map((item) => (
                <li
                  key={item.id}
                  className={`space-y-3 p-4 ${item.active ? 'bg-white' : 'bg-slate-50/70 text-slate-500'}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        to={`/items/${item.id}`}
                        className="block font-medium text-slate-900 hover:text-teal-700"
                      >
                        {item.name}
                      </Link>
                      <span className="font-mono text-xs text-slate-500">{item.sku}</span>
                    </div>
                    <StockStatus
                      active={item.active}
                      quantity={item.quantity}
                      lowStock={item.lowStock}
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs text-slate-600">
                    <span className="tabular-nums">
                      {COPY.table.quantity}:{' '}
                      <strong className="font-semibold text-slate-900">
                        {item.quantity} {item.unit}
                      </strong>
                    </span>
                    <span className="tabular-nums">
                      {COPY.table.reorderLevel}: {item.reorderLevel}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {canWriteStock ? (
                      <>
                        <button
                          type="button"
                          disabled={!item.active}
                          onClick={() => {
                            openRecordStock({ item, initialType: 'IN' });
                          }}
                          className="inline-flex min-h-10 items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800 disabled:opacity-40"
                        >
                          <ArrowDownLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
                          <span>{COPY.items.rowIn}</span>
                        </button>
                        <button
                          type="button"
                          disabled={!item.active || item.quantity <= 0}
                          onClick={() => {
                            openRecordStock({ item, initialType: 'OUT' });
                          }}
                          className="inline-flex min-h-10 items-center gap-1 rounded border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-800 disabled:opacity-40"
                        >
                          <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                          <span>{COPY.items.rowOut}</span>
                        </button>
                      </>
                    ) : null}
                    <Link
                      to={`/items/${item.id}`}
                      className="inline-flex min-h-10 items-center rounded border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-teal-800"
                    >
                      {COPY.items.rowDetail}
                    </Link>
                  </div>
                </li>
              ))}
            </ul>

            <div className="hidden overflow-x-auto md:block">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-xs font-medium text-slate-500">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 text-left">
                      {COPY.table.item}
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-left">
                      {COPY.table.unit}
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-right">
                      {COPY.table.quantity}
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-right">
                      <span className="inline-flex items-center justify-end gap-1">
                        <span>{COPY.table.reorderLevel}</span>
                        <HelpPopover
                          term={COPY.table.reorderLevel}
                          explanation={COPY.glossary.reorderLevel}
                        />
                      </span>
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-left">
                      {COPY.table.status}
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-right">
                      {COPY.table.action}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {items.map((item) => {
                    const percent = getStockBarPercent(item.quantity, item.reorderLevel);
                    const barColor = !item.active
                      ? 'bg-slate-300'
                      : item.quantity <= 0
                        ? 'bg-rose-500'
                        : item.lowStock
                          ? 'bg-amber-500'
                          : 'bg-emerald-600';

                    return (
                      <tr
                        key={item.id}
                        className={
                          item.active
                            ? 'hover:bg-slate-50/80'
                            : 'bg-slate-50/60 text-slate-500 hover:bg-slate-100/60'
                        }
                      >
                        <td className="px-4 py-3">
                          <Link
                            to={`/items/${item.id}`}
                            className={`block font-medium ${
                              item.active
                                ? 'text-slate-900 hover:text-teal-700'
                                : 'text-slate-500 hover:text-slate-700'
                            }`}
                          >
                            {item.name}
                          </Link>
                          <Link
                            to={`/items/${item.id}`}
                            className="font-mono text-xs text-slate-500 hover:text-teal-700 hover:underline"
                          >
                            {item.sku}
                          </Link>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                          {item.unit}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <div className="inline-flex flex-col items-end gap-1">
                            <span className="font-semibold text-slate-900 tabular-nums">
                              {item.quantity}
                            </span>
                            <div
                              aria-hidden="true"
                              className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100"
                            >
                              <div
                                className={`h-full rounded-full ${barColor}`}
                                style={{ width: `${percent}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right text-slate-600 tabular-nums">
                          {item.reorderLevel}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <StockStatus
                            active={item.active}
                            quantity={item.quantity}
                            lowStock={item.lowStock}
                          />
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {canWriteStock ? (
                              <>
                                <button
                                  type="button"
                                  disabled={!item.active}
                                  onClick={() => {
                                    openRecordStock({ item, initialType: 'IN' });
                                  }}
                                  aria-label={`${COPY.items.rowIn} ${item.sku}`}
                                  className="inline-flex min-h-9 items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                  <ArrowDownLeft
                                    className="h-3.5 w-3.5"
                                    strokeWidth={1.75}
                                    aria-hidden="true"
                                  />
                                  <span>{COPY.items.rowIn}</span>
                                </button>

                                <button
                                  type="button"
                                  disabled={!item.active || item.quantity <= 0}
                                  onClick={() => {
                                    openRecordStock({ item, initialType: 'OUT' });
                                  }}
                                  aria-label={`${COPY.items.rowOut} ${item.sku}`}
                                  className="inline-flex min-h-9 items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2 py-1 text-xs font-medium text-rose-800 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                  <ArrowUpRight
                                    className="h-3.5 w-3.5"
                                    strokeWidth={1.75}
                                    aria-hidden="true"
                                  />
                                  <span>{COPY.items.rowOut}</span>
                                </button>

                                <Link
                                  to={`/labels?itemId=${item.id}`}
                                  aria-label={`${COPY.items.rowLabel} ${item.sku}`}
                                  className="inline-flex min-h-9 items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                >
                                  <Barcode
                                    className="h-3.5 w-3.5"
                                    strokeWidth={1.75}
                                    aria-hidden="true"
                                  />
                                  <span className="hidden xl:inline">{COPY.items.rowLabel}</span>
                                </Link>
                              </>
                            ) : null}

                            <Link
                              to={`/items/${item.id}`}
                              className="inline-flex min-h-9 items-center rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-teal-800 hover:bg-slate-50"
                            >
                              {COPY.items.rowDetail}
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <KeysetLoadMore
              hasNextPage={itemsQuery.hasNextPage}
              isFetchingNextPage={itemsQuery.isFetchingNextPage}
              onLoadMore={() => {
                void itemsQuery.fetchNextPage();
              }}
              itemCount={items.length}
            />
          </>
        )}
      </div>

      <ItemFormModal
        open={createOpen}
        onClose={() => {
          setCreateOpen(false);
        }}
      />
    </div>
  );
}
