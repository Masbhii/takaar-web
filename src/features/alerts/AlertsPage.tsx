import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowDownLeft,
  Bell,
  Check,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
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
import { StockStatus } from '../../components/StockStatus';
import { useToast } from '../../components/toastStore';
import { COPY } from '../../copy/id';
import { formatDateTime } from '../../utils/format';
import { useRecordStock } from '../movements/recordStockStore';

export function AlertsPage() {
  const { hasRole } = useAuth();
  const isAdmin = hasRole('ADMIN');
  const canRecordIn = hasRole('ADMIN', 'STAFF');
  const { openRecordStock } = useRecordStock();
  const queryClient = useQueryClient();
  const { pushToast } = useToast();

  const [historyOpen, setHistoryOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<AlertStatusFilter>('open');
  const [acknowledgingId, setAcknowledgingId] = useState<number | null>(null);

  const liveLowStockQuery = useInfiniteQuery({
    queryKey: ['alerts', 'live-low-stock'],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => listLowStockItems({ cursor: pageParam, limit: 25 }),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });

  const alertHistoryQuery = useInfiniteQuery({
    queryKey: ['alerts', 'history', statusFilter],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => listAlerts({ status: statusFilter, cursor: pageParam, limit: 25 }),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: historyOpen,
  });

  const acknowledgeMutation = useMutation({
    mutationFn: (alertId: number) => acknowledgeAlert(alertId),
    onMutate: (alertId) => {
      setAcknowledgingId(alertId);
    },
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['alerts'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      pushToast(COPY.alerts.acknowledgedToast(updated.sku), 'success');
    },
    onSettled: () => {
      setAcknowledgingId(null);
    },
  });

  const liveItems = liveLowStockQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const alerts = alertHistoryQuery.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <div className="space-y-6">
      <p className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
        {COPY.alerts.twoListsNote}
      </p>

      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-4 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">{COPY.alerts.liveSectionTitle}</h2>
        </div>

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
              title={COPY.alerts.emptyLiveTitle}
              description={COPY.alerts.emptyLiveDesc}
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-xs font-medium text-slate-500">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 text-left">
                      {COPY.table.item}
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-right">
                      {COPY.table.quantity}
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-right">
                      {COPY.table.reorderLevel}
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-left">
                      {COPY.table.status}
                    </th>
                    {canRecordIn ? (
                      <th scope="col" className="px-4 py-2.5 text-right">
                        {COPY.table.action}
                      </th>
                    ) : null}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {liveItems.map((item) => {
                    const deficit = Math.max(0, item.reorderLevel - item.quantity);
                    return (
                      <tr key={item.id} className="hover:bg-slate-50/80">
                        <td className="px-4 py-3">
                          <Link
                            to={`/items/${item.id}`}
                            className="block font-medium text-slate-900 hover:text-teal-700"
                          >
                            {item.name}
                          </Link>
                          <span className="font-mono text-xs text-slate-500">
                            {item.sku} · {COPY.alerts.deficitText(deficit)}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-amber-700 tabular-nums">
                          {item.quantity} {item.unit}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right text-slate-600 tabular-nums">
                          {item.reorderLevel} {item.unit}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <StockStatus
                            active={item.active}
                            quantity={item.quantity}
                            lowStock={item.lowStock}
                          />
                        </td>
                        {canRecordIn ? (
                          <td className="whitespace-nowrap px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                openRecordStock({ item, initialType: 'IN' });
                              }}
                              className="inline-flex min-h-9 items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100"
                            >
                              <ArrowDownLeft
                                className="h-3.5 w-3.5"
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                              <span>{COPY.alerts.recordInAction}</span>
                            </button>
                          </td>
                        ) : null}
                      </tr>
                    );
                  })}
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
      </section>

      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <button
          type="button"
          onClick={() => {
            setHistoryOpen((prev) => !prev);
          }}
          aria-expanded={historyOpen}
          className="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50"
        >
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              {COPY.alerts.historySectionTitle}
            </h2>
            <p className="text-xs text-slate-500">{COPY.alerts.acknowledgeHint}</p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-teal-800">
            <span>
              {historyOpen ? COPY.alerts.toggleHistoryClose : COPY.alerts.toggleHistoryOpen}
            </span>
            {historyOpen ? (
              <ChevronUp className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            )}
          </span>
        </button>

        {historyOpen ? (
          <div className="border-t border-slate-200">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/60 px-4 py-3">
              <div
                role="group"
                aria-label={COPY.alerts.filterGroupAria}
                className="inline-flex rounded-md border border-slate-200 bg-white p-0.5"
              >
                {(
                  [
                    { key: 'open', label: COPY.alerts.filterOpen },
                    { key: 'acknowledged', label: COPY.alerts.filterAcknowledged },
                    { key: 'all', label: COPY.alerts.filterAll },
                  ] as const
                ).map((option) => (
                  <button
                    key={option.key}
                    type="button"
                    onClick={() => {
                      setStatusFilter(option.key);
                    }}
                    aria-pressed={statusFilter === option.key}
                    className={`min-h-9 rounded px-3 py-1 text-xs font-medium transition-colors ${
                      statusFilter === option.key
                        ? 'bg-teal-50 text-teal-800'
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
              <TableSkeleton rows={4} columns={6} />
            ) : alerts.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  icon={Bell}
                  title={
                    statusFilter === 'open'
                      ? COPY.alerts.emptyOpenTitle
                      : COPY.alerts.emptyFilteredTitle
                  }
                  description={COPY.alerts.emptyHistoryDesc}
                />
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-sm">
                    <thead className="bg-slate-50 text-xs font-medium text-slate-500">
                      <tr>
                        <th scope="col" className="px-4 py-2.5 text-left">
                          {COPY.table.triggeredAt}
                        </th>
                        <th scope="col" className="px-4 py-2.5 text-left">
                          {COPY.table.item}
                        </th>
                        <th scope="col" className="px-4 py-2.5 text-right">
                          {COPY.table.qtyAtAlert}
                        </th>
                        <th scope="col" className="px-4 py-2.5 text-right">
                          {COPY.table.reorderLevel}
                        </th>
                        <th scope="col" className="px-4 py-2.5 text-left">
                          {COPY.table.status}
                        </th>
                        {isAdmin ? (
                          <th scope="col" className="px-4 py-2.5 text-right">
                            {COPY.table.action}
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
                            <td className="px-4 py-3">
                              <Link
                                to={`/items/${alert.itemId}`}
                                className="block font-medium text-slate-900 hover:text-teal-700"
                              >
                                {alert.itemName}
                              </Link>
                              <span className="font-mono text-xs text-slate-500">{alert.sku}</span>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-right font-medium text-amber-700 tabular-nums">
                              {alert.quantity}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-right text-slate-600 tabular-nums">
                              {alert.reorderLevel}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3">
                              {isAcknowledged ? (
                                <div className="space-y-0.5">
                                  <StatusBadge tone="slate">
                                    {COPY.alerts.statusAcknowledged}
                                  </StatusBadge>
                                  {alert.acknowledgedBy ? (
                                    <p className="text-[11px] text-slate-500">
                                      {COPY.alerts.acknowledgedBy(alert.acknowledgedBy)}
                                    </p>
                                  ) : null}
                                </div>
                              ) : (
                                <StatusBadge tone="amber">{COPY.alerts.statusOpen}</StatusBadge>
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
                                    className="inline-flex min-h-9 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
                                  >
                                    <Check
                                      className="h-3.5 w-3.5"
                                      strokeWidth={1.75}
                                      aria-hidden="true"
                                    />
                                    <span>
                                      {acknowledgingId === alert.id
                                        ? COPY.alerts.acknowledging
                                        : COPY.alerts.acknowledgeAction}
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
        ) : null}
      </section>
    </div>
  );
}
