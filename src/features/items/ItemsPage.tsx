import { useInfiniteQuery } from '@tanstack/react-query';
import { Package, Plus, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listItems } from '../../api/endpoints/items';
import { useAuth } from '../../auth/authContextStore';
import { EmptyState } from '../../components/EmptyState';
import { KeysetLoadMore } from '../../components/KeysetLoadMore';
import { TableSkeleton } from '../../components/LoadingSkeleton';
import { ProblemBanner } from '../../components/ProblemBanner';
import { StatusBadge } from '../../components/StatusBadge';
import { ItemFormModal } from './ItemFormModal';

type ActiveFilter = 'all' | 'active' | 'inactive';

export function ItemsPage() {
  const { hasRole } = useAuth();
  const isAdmin = hasRole('ADMIN');

  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<ActiveFilter>('all');
  const [lowStockOnly, setLowStockOnly] = useState(false);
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
    activeFilter === 'active' ? true : activeFilter === 'inactive' ? false : undefined;

  const itemsQuery = useInfiniteQuery({
    queryKey: ['items', { q: debouncedQuery, active: activeParam, lowStock: lowStockOnly }],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      listItems({
        q: debouncedQuery || undefined,
        active: activeParam,
        lowStock: lowStockOnly ? true : undefined,
        cursor: pageParam,
        limit: 25,
      }),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });

  const items = itemsQuery.data?.pages.flatMap((page) => page.items) ?? [];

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
            placeholder="Search by SKU or name prefix..."
            aria-label="Search items"
            className="block w-full rounded-md border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/20 focus:outline-none"
          />
        </div>

        {isAdmin ? (
          <button
            type="button"
            onClick={() => {
              setCreateOpen(true);
            }}
            className="inline-flex items-center justify-center gap-1.5 rounded-md bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            <span>New Item</span>
          </button>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div
          role="group"
          aria-label="Filter by item status"
          className="inline-flex rounded-md border border-slate-200 bg-white p-0.5"
        >
          {(
            [
              { key: 'all', label: 'All' },
              { key: 'active', label: 'Active' },
              { key: 'inactive', label: 'Inactive' },
            ] as const
          ).map((option) => (
            <button
              key={option.key}
              type="button"
              onClick={() => {
                setActiveFilter(option.key);
              }}
              aria-pressed={activeFilter === option.key}
              className={`rounded px-3 py-1 text-xs font-medium transition-colors ${
                activeFilter === option.key
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            setLowStockOnly((prev) => !prev);
          }}
          aria-pressed={lowStockOnly}
          className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
            lowStockOnly
              ? 'border-amber-300 bg-amber-50 text-amber-800'
              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          Low Stock Only
        </button>
      </div>

      <ProblemBanner error={itemsQuery.error} />

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        {itemsQuery.isLoading ? (
          <TableSkeleton rows={6} columns={6} />
        ) : items.length === 0 ? (
          <div className="p-4">
            <EmptyState
              icon={Package}
              title="No matching items"
              description="Adjust your search query or filters, or add a new item to the catalog."
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-xs font-medium text-slate-500">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 text-left">
                      SKU
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-left">
                      Name
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-left">
                      Unit
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-right">
                      Quantity
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-right">
                      Reorder Level
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-left">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {items.map((item) => (
                    <tr
                      key={item.id}
                      className={
                        item.active
                          ? 'hover:bg-slate-50/80'
                          : 'bg-slate-50/60 text-slate-500 hover:bg-slate-100/60'
                      }
                    >
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-medium">
                        <Link
                          to={`/items/${item.id}`}
                          className={
                            item.active
                              ? 'text-indigo-600 hover:text-indigo-800 hover:underline'
                              : 'text-slate-500 hover:text-slate-700 hover:underline'
                          }
                        >
                          {item.sku}
                        </Link>
                      </td>
                      <td className="px-4 py-3 font-medium">
                        <Link
                          to={`/items/${item.id}`}
                          className={
                            item.active
                              ? 'text-slate-900 hover:text-indigo-600'
                              : 'text-slate-500 hover:text-slate-700'
                          }
                        >
                          {item.name}
                        </Link>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                        {item.unit}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-medium tabular-nums">
                        {item.quantity}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right text-slate-600 tabular-nums">
                        {item.reorderLevel}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {!item.active ? (
                            <StatusBadge tone="slate">Inactive</StatusBadge>
                          ) : item.lowStock ? (
                            <StatusBadge tone="amber">Low Stock</StatusBadge>
                          ) : (
                            <StatusBadge tone="emerald">In Stock</StatusBadge>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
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
