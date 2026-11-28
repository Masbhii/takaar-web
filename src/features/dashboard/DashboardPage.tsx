import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  Bell,
  ClipboardCheck,
  Package,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { listAlerts, listLowStockItems } from '../../api/endpoints/alerts';
import { listItems } from '../../api/endpoints/items';
import { listMovements } from '../../api/endpoints/movements';
import { listOpnameSessions } from '../../api/endpoints/opname';
import type { MovementType } from '../../api/types';
import { EmptyState } from '../../components/EmptyState';
import { TableSkeleton } from '../../components/LoadingSkeleton';
import { ProblemBanner } from '../../components/ProblemBanner';
import { StatusBadge, type BadgeTone } from '../../components/StatusBadge';
import { formatCountIndicator, formatDateTime, formatSignedDelta } from '../../utils/format';

const MOVEMENT_TONE: Record<MovementType, BadgeTone> = {
  IN: 'emerald',
  OUT: 'rose',
  ADJUSTMENT: 'indigo',
};

export function DashboardPage() {
  const activeItemsQuery = useQuery({
    queryKey: ['dashboard', 'active-items'],
    queryFn: () => listItems({ active: true, limit: 100 }),
  });

  const lowStockQuery = useQuery({
    queryKey: ['dashboard', 'low-stock'],
    queryFn: () => listLowStockItems({ limit: 100 }),
  });

  const openAlertsQuery = useQuery({
    queryKey: ['dashboard', 'open-alerts'],
    queryFn: () => listAlerts({ status: 'open', limit: 100 }),
  });

  const opnameQuery = useQuery({
    queryKey: ['dashboard', 'opname-sessions'],
    queryFn: () => listOpnameSessions({ limit: 10 }),
  });

  const movementsQuery = useQuery({
    queryKey: ['dashboard', 'recent-movements'],
    queryFn: () => listMovements({ limit: 10 }),
  });

  const openOpname = opnameQuery.data?.items.find((session) => session.status === 'OPEN') ?? null;

  const firstError =
    activeItemsQuery.error ??
    lowStockQuery.error ??
    openAlertsQuery.error ??
    opnameQuery.error ??
    movementsQuery.error;

  const activeItemsValue = activeItemsQuery.data
    ? formatCountIndicator(
        activeItemsQuery.data.items.length,
        activeItemsQuery.data.nextCursor !== null,
      )
    : '—';

  const lowStockCount = lowStockQuery.data?.items.length ?? 0;
  const lowStockValue = lowStockQuery.data
    ? formatCountIndicator(lowStockCount, lowStockQuery.data.nextCursor !== null)
    : '—';

  const openAlertsCount = openAlertsQuery.data?.items.length ?? 0;
  const openAlertsValue = openAlertsQuery.data
    ? formatCountIndicator(openAlertsCount, openAlertsQuery.data.nextCursor !== null)
    : '—';

  const opnameValue = opnameQuery.isLoading ? '—' : openOpname ? '1 Open' : 'None';

  return (
    <div className="space-y-6">
      <ProblemBanner error={firstError} />

      {openOpname ? (
        <div className="flex flex-col justify-between gap-3 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-3 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <ClipboardCheck
              className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <div className="text-sm">
              <p className="font-medium text-indigo-950">
                Active stock opname session: {openOpname.name}
              </p>
              <p className="text-xs text-indigo-800">
                Started by {openOpname.createdBy} on {formatDateTime(openOpname.createdAt)}
              </p>
            </div>
          </div>
          <Link
            to="/opname"
            className="inline-flex items-center gap-1 self-start rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 sm:self-auto"
          >
            <span>Open opname</span>
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>
      ) : null}

      <section aria-label="Inventory summary" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          to="/items"
          className="rounded-lg border border-slate-200 bg-white p-4 transition-colors hover:border-slate-300"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Active Items</span>
            <Package className="h-4 w-4 text-slate-400" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {activeItemsValue}
          </p>
        </Link>

        <Link
          to="/alerts"
          className="rounded-lg border border-slate-200 bg-white p-4 transition-colors hover:border-slate-300"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Low-Stock Items</span>
            <AlertTriangle
              className={`h-4 w-4 ${lowStockCount > 0 ? 'text-amber-600' : 'text-slate-400'}`}
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </div>
          <p
            className={`mt-2 text-2xl font-semibold tracking-tight tabular-nums ${
              lowStockCount > 0 ? 'text-amber-700' : 'text-slate-900'
            }`}
          >
            {lowStockValue}
          </p>
        </Link>

        <Link
          to="/alerts"
          className="rounded-lg border border-slate-200 bg-white p-4 transition-colors hover:border-slate-300"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Open Alerts</span>
            <Bell
              className={`h-4 w-4 ${openAlertsCount > 0 ? 'text-rose-600' : 'text-slate-400'}`}
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </div>
          <p
            className={`mt-2 text-2xl font-semibold tracking-tight tabular-nums ${
              openAlertsCount > 0 ? 'text-rose-700' : 'text-slate-900'
            }`}
          >
            {openAlertsValue}
          </p>
        </Link>

        <Link
          to="/opname"
          className="rounded-lg border border-slate-200 bg-white p-4 transition-colors hover:border-slate-300"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Active Opname</span>
            <ClipboardCheck
              className={`h-4 w-4 ${openOpname ? 'text-indigo-600' : 'text-slate-400'}`}
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </div>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {opnameValue}
          </p>
        </Link>
      </section>

      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Recent Stock Movements</h2>
            <p className="text-xs text-slate-500">Latest 10 entries in the inventory ledger</p>
          </div>
          <Link
            to="/movements"
            className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
          >
            <span>View ledger</span>
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>

        {movementsQuery.isLoading ? (
          <TableSkeleton rows={5} columns={6} />
        ) : movementsQuery.data && movementsQuery.data.items.length > 0 ? (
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
                    Reason
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {movementsQuery.data.items.map((movement) => (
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
                      <StatusBadge tone={MOVEMENT_TONE[movement.type]}>{movement.type}</StatusBadge>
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
                    <td className="max-w-xs truncate px-4 py-2.5 text-xs text-slate-600">
                      {movement.reason || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-4">
            <EmptyState
              icon={ArrowLeftRight}
              title="No stock movements recorded"
              description="Stock receipts, dispatches, and opname adjustments will appear here."
            />
          </div>
        )}
      </section>
    </div>
  );
}
