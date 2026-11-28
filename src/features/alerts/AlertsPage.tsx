import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Bell, Check } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { acknowledgeAlert, listAlerts, listLowStockItems } from '../../api/endpoints/alerts';
import type { AlertStatusFilter } from '../../api/types';
import { useAuth } from '../../auth/authContextStore';
import { EmptyState } from '../../components/EmptyState';
import { KeysetLoadMore } from '../../components/KeysetLoadMore';
import { TableSkeleton } from '../../components/LoadingSkeleton';
import { ProblemBanner } from '../../components/ProblemBanner';
import { StatusBadge } from '../../components/StatusBadge';
import { useToast } from '../../components/toastStore';
import { formatDateTime } from '../../utils/format';

type AlertsTab = 'live' | 'history';

export function AlertsPage() {
  const { hasRole } = useAuth();
  const isAdmin = hasRole('ADMIN');
  const queryClient = useQueryClient();
  const { pushToast } = useToast();

  const [activeTab, setActiveTab] = useState<AlertsTab>('live');
  const [statusFilter, setStatusFilter] = useState<AlertStatusFilter>('open');
  const [acknowledgingId, setAcknowledgingId] = useState<number | null>(null);

  const liveLowStockQuery = useInfiniteQuery({
    queryKey: ['alerts', 'live-low-stock'],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => listLowStockItems({ cursor: pageParam, limit: 25 }),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: activeTab === 'live',
  });

  const alertHistoryQuery = useInfiniteQuery({
    queryKey: ['alerts', 'history', statusFilter],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => listAlerts({ status: statusFilter, cursor: pageParam, limit: 25 }),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: activeTab === 'history',
  });

  const acknowledgeMutation = useMutation({
    mutationFn: (alertId: number) => acknowledgeAlert(alertId),
    onMutate: (alertId) => {
      setAcknowledgingId(alertId);
    },
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['alerts'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      pushToast(`Acknowledged alert for ${updated.sku}.`, 'success');
    },
    onSettled: () => {
      setAcknowledgingId(null);
    },
  });

  const liveItems = liveLowStockQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const alerts = alertHistoryQuery.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-4">
          <div role="tablist" aria-label="Low-stock alert views" className="flex gap-6">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'live'}
              onClick={() => {
                setActiveTab('live');
              }}
              className={`border-b-2 py-3 text-sm font-medium transition-colors ${
                activeTab === 'live'
                  ? 'border-indigo-600 text-indigo-700'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Live Low Stock
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'history'}
              onClick={() => {
                setActiveTab('history');
              }}
              className={`border-b-2 py-3 text-sm font-medium transition-colors ${
                activeTab === 'history'
                  ? 'border-indigo-600 text-indigo-700'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Alert History
            </button>
          </div>
        </div>

        {activeTab === 'live' ? (
          <div>
            {liveLowStockQuery.error ? (
              <div className="p-4">
                <ProblemBanner error={liveLowStockQuery.error} />
              </div>
            ) : liveLowStockQuery.isLoading ? (
              <TableSkeleton rows={5} columns={6} />
            ) : liveItems.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  icon={AlertTriangle}
                  title="No low-stock items"
                  description="All active items are currently above their reorder levels."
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
                          Current Qty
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
                      {liveItems.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50/80">
                          <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-medium">
                            <Link
                              to={`/items/${item.id}`}
                              className="text-indigo-600 hover:text-indigo-800 hover:underline"
                            >
                              {item.sku}
                            </Link>
                          </td>
                          <td className="px-4 py-3 font-medium text-slate-900">
                            <Link to={`/items/${item.id}`} className="hover:text-indigo-600">
                              {item.name}
                            </Link>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                            {item.unit}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-amber-700 tabular-nums">
                            {item.quantity}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right text-slate-600 tabular-nums">
                            {item.reorderLevel}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            <StatusBadge tone="amber">Low Stock</StatusBadge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <KeysetLoadMore
                  hasNextPage={liveLowStockQuery.hasNextPage}
                  isFetchingNextPage={liveLowStockQuery.isFetchingNextPage}
                  onLoadMore={() => {
                    void liveLowStockQuery.fetchNextPage();
                  }}
                  itemCount={liveItems.length}
                />
              </>
            )}
          </div>
        ) : (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/60 px-4 py-3">
              <div
                role="group"
                aria-label="Filter alert history by status"
                className="inline-flex rounded-md border border-slate-200 bg-white p-0.5"
              >
                {(
                  [
                    { key: 'open', label: 'Open' },
                    { key: 'acknowledged', label: 'Acknowledged' },
                    { key: 'all', label: 'All' },
                  ] as const
                ).map((option) => (
                  <button
                    key={option.key}
                    type="button"
                    onClick={() => {
                      setStatusFilter(option.key);
                    }}
                    aria-pressed={statusFilter === option.key}
                    className={`rounded px-3 py-1 text-xs font-medium transition-colors ${
                      statusFilter === option.key
                        ? 'bg-indigo-50 text-indigo-700'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            {acknowledgeMutation.error ? (
              <div className="p-4 pb-0">
                <ProblemBanner error={acknowledgeMutation.error} />
              </div>
            ) : null}

            {alertHistoryQuery.error ? (
              <div className="p-4">
                <ProblemBanner error={alertHistoryQuery.error} />
              </div>
            ) : alertHistoryQuery.isLoading ? (
              <div className="p-6 text-sm text-slate-500">Loading alert history...</div>
            ) : alerts.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  icon={Bell}
                  title={
                    statusFilter === 'open'
                      ? 'No open low-stock alerts.'
                      : 'No alerts match this filter.'
                  }
                  description="Low-stock alerts are triggered when stock drops at or below an item's reorder level."
                />
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-sm">
                    <thead className="bg-slate-50 text-xs font-medium text-slate-500">
                      <tr>
                        <th scope="col" className="px-4 py-2.5 text-left">
                          Triggered
                        </th>
                        <th scope="col" className="px-4 py-2.5 text-left">
                          SKU
                        </th>
                        <th scope="col" className="px-4 py-2.5 text-left">
                          Item
                        </th>
                        <th scope="col" className="px-4 py-2.5 text-right">
                          Qty at Alert
                        </th>
                        <th scope="col" className="px-4 py-2.5 text-right">
                          Reorder Level
                        </th>
                        <th scope="col" className="px-4 py-2.5 text-left">
                          Status
                        </th>
                        {isAdmin ? (
                          <th scope="col" className="px-4 py-2.5 text-right">
                            Action
                          </th>
                        ) : null}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white">
                      {alerts.map((alert) => {
                        const isAcknowledged = alert.acknowledgedAt !== null;
                        return (
                          <tr key={alert.id} className="hover:bg-slate-50/80">
                            <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600 tabular-nums">
                              {formatDateTime(alert.createdAt)}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-medium">
                              <Link
                                to={`/items/${alert.itemId}`}
                                className="text-indigo-600 hover:text-indigo-800 hover:underline"
                              >
                                {alert.sku}
                              </Link>
                            </td>
                            <td className="px-4 py-3 text-slate-900">{alert.itemName}</td>
                            <td className="whitespace-nowrap px-4 py-3 text-right font-medium text-amber-700 tabular-nums">
                              {alert.quantity}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-right text-slate-600 tabular-nums">
                              {alert.reorderLevel}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3">
                              {isAcknowledged ? (
                                <div className="space-y-0.5">
                                  <StatusBadge tone="slate">Acknowledged</StatusBadge>
                                  {alert.acknowledgedBy ? (
                                    <p className="text-[11px] text-slate-500">
                                      by {alert.acknowledgedBy}
                                    </p>
                                  ) : null}
                                </div>
                              ) : (
                                <StatusBadge tone="amber">Open</StatusBadge>
                              )}
                            </td>
                            {isAdmin ? (
                              <td className="whitespace-nowrap px-4 py-3 text-right">
                                {!isAcknowledged ? (
                                  <button
                                    type="button"
                                    disabled={acknowledgingId === alert.id}
                                    onClick={() => {
                                      acknowledgeMutation.mutate(alert.id);
                                    }}
                                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
                                  >
                                    <Check
                                      className="h-3.5 w-3.5"
                                      strokeWidth={1.75}
                                      aria-hidden="true"
                                    />
                                    <span>
                                      {acknowledgingId === alert.id
                                        ? 'Acknowledging...'
                                        : 'Acknowledge'}
                                    </span>
                                  </button>
                                ) : (
                                  <span className="text-xs text-slate-400">—</span>
                                )}
                              </td>
                            ) : null}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <KeysetLoadMore
                  hasNextPage={alertHistoryQuery.hasNextPage}
                  isFetchingNextPage={alertHistoryQuery.isFetchingNextPage}
                  onLoadMore={() => {
                    void alertHistoryQuery.fetchNextPage();
                  }}
                  itemCount={alerts.length}
                />
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
