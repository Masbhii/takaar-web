import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Barcode,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  Package,
  SlidersHorizontal,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { listAlerts, listLowStockItems } from '../../api/endpoints/alerts';
import { listItems } from '../../api/endpoints/items';
import { listMovements } from '../../api/endpoints/movements';
import { listOpnameSessions } from '../../api/endpoints/opname';
import type { MovementType } from '../../api/types';
import { useAuth } from '../../auth/authContextStore';
import { EmptyState } from '../../components/EmptyState';
import { TableSkeleton } from '../../components/LoadingSkeleton';
import { ProblemBanner } from '../../components/ProblemBanner';
import { StatusBadge, type BadgeTone } from '../../components/StatusBadge';
import { COPY } from '../../copy/id';
import { formatCountIndicator, formatDateTime, formatSignedDelta } from '../../utils/format';
import { useRecordStock } from '../movements/recordStockStore';

const MOVEMENT_TONE: Record<MovementType, BadgeTone> = {
  IN: 'emerald',
  OUT: 'rose',
  ADJUSTMENT: 'slate',
};

function MovementTypeBadge({ type }: { type: MovementType }) {
  const Icon =
    type === 'IN' ? ArrowDownLeft : type === 'OUT' ? ArrowUpRight : SlidersHorizontal;
  return (
    <StatusBadge tone={MOVEMENT_TONE[type]}>
      <Icon className="h-3 w-3 shrink-0" strokeWidth={2} aria-hidden="true" />
      <span>{COPY.movementTypes[type]}</span>
    </StatusBadge>
  );
}

export function DashboardPage() {
  const { hasRole } = useAuth();
  const canWrite = hasRole('ADMIN', 'STAFF');
  const { openRecordStock } = useRecordStock();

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

  const activeItemsList = activeItemsQuery.data?.items ?? [];
  const movementsList = movementsQuery.data?.items ?? [];

  const activeItemsValue = activeItemsQuery.data
    ? formatCountIndicator(activeItemsList.length, activeItemsQuery.data.nextCursor !== null)
    : '—';

  const lowStockCount = lowStockQuery.data?.items.length ?? 0;
  const lowStockValue = lowStockQuery.data
    ? formatCountIndicator(lowStockCount, lowStockQuery.data.nextCursor !== null)
    : '—';

  const openAlertsCount = openAlertsQuery.data?.items.length ?? 0;
  const openAlertsValue = openAlertsQuery.data
    ? formatCountIndicator(openAlertsCount, openAlertsQuery.data.nextCursor !== null)
    : '—';

  const showOnboarding =
    !activeItemsQuery.isLoading &&
    !movementsQuery.isLoading &&
    (activeItemsList.length === 0 || movementsList.length === 0);

  const checklistItems = [
    {
      key: 'addItem',
      label: COPY.dashboard.checklistSteps.addItem,
      done: activeItemsList.length > 0,
      to: '/items',
    },
    {
      key: 'initialStock',
      label: COPY.dashboard.checklistSteps.initialStock,
      done: activeItemsList.some((item) => item.quantity > 0),
      to: '/items',
    },
    {
      key: 'reorderLevel',
      label: COPY.dashboard.checklistSteps.reorderLevel,
      done: activeItemsList.some((item) => item.reorderLevel > 0),
      to: '/items',
    },
    {
      key: 'firstMovement',
      label: COPY.dashboard.checklistSteps.firstMovement,
      done: movementsList.length > 0,
      to: '/movements',
    },
  ];

  return (
    <div className="space-y-6">
      <ProblemBanner error={firstError} />

      {openOpname ? (
        <div className="flex flex-col justify-between gap-3 rounded-lg border border-teal-200 bg-teal-50 px-4 py-3 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <ClipboardCheck
              className="mt-0.5 h-4 w-4 shrink-0 text-teal-700"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <div className="text-sm">
              <p className="font-medium text-teal-950">
                {COPY.dashboard.openOpnameBanner(openOpname.name)}
              </p>
              <p className="text-xs text-teal-800">
                {COPY.dashboard.startedBy(
                  openOpname.createdBy,
                  formatDateTime(openOpname.createdAt),
                )}
              </p>
            </div>
          </div>
          <Link
            to={`/opname/${openOpname.id}`}
            className="inline-flex min-h-10 items-center gap-1 self-start rounded-md bg-teal-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-800 sm:self-auto"
          >
            <span>{COPY.dashboard.continueOpname}</span>
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>
      ) : null}

      <section aria-label={COPY.dashboard.todayTitle} className="space-y-3">
        <h2 className="text-sm font-semibold text-slate-900">{COPY.dashboard.todayTitle}</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {canWrite ? (
            <>
              <button
                type="button"
                onClick={() => {
                  openRecordStock({ initialType: 'IN' });
                }}
                className="flex min-h-20 flex-col justify-between rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 text-left transition-colors hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
              >
                <ArrowDownLeft className="h-5 w-5 text-emerald-700" strokeWidth={1.75} />
                <span className="mt-2 text-sm font-semibold text-emerald-950">
                  {COPY.dashboard.actionIn}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  openRecordStock({ initialType: 'OUT' });
                }}
                className="flex min-h-20 flex-col justify-between rounded-lg border border-rose-200 bg-rose-50/70 p-4 text-left transition-colors hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
              >
                <ArrowUpRight className="h-5 w-5 text-rose-700" strokeWidth={1.75} />
                <span className="mt-2 text-sm font-semibold text-rose-950">
                  {COPY.dashboard.actionOut}
                </span>
              </button>
            </>
          ) : null}

          <Link
            to="/alerts"
            className="flex min-h-20 flex-col justify-between rounded-lg border border-slate-200 bg-white p-4 transition-colors hover:border-slate-300"
          >
            <AlertTriangle
              className={`h-5 w-5 ${lowStockCount > 0 ? 'text-amber-600' : 'text-slate-400'}`}
              strokeWidth={1.75}
            />
            <span className="mt-2 text-sm font-semibold text-slate-900 tabular-nums">
              {COPY.dashboard.actionLowStock(lowStockValue)}
            </span>
          </Link>

          <Link
            to={openOpname ? `/opname/${openOpname.id}` : '/opname'}
            className="flex min-h-20 flex-col justify-between rounded-lg border border-slate-200 bg-white p-4 transition-colors hover:border-slate-300"
          >
            <ClipboardCheck
              className={`h-5 w-5 ${openOpname ? 'text-teal-700' : 'text-slate-400'}`}
              strokeWidth={1.75}
            />
            <div className="mt-2">
              <span className="block text-sm font-semibold text-slate-900">
                {COPY.dashboard.activeOpname}
              </span>
              <span className="block text-xs text-slate-500">
                {openOpname ? COPY.dashboard.actionOpnameRunning : COPY.dashboard.actionOpnameStart}
              </span>
            </div>
          </Link>

          {canWrite ? (
            <Link
              to="/labels"
              className="flex min-h-20 flex-col justify-between rounded-lg border border-slate-200 bg-white p-4 transition-colors hover:border-slate-300"
            >
              <Barcode className="h-5 w-5 text-slate-500" strokeWidth={1.75} />
              <span className="mt-2 text-sm font-semibold text-slate-900">
                {COPY.dashboard.actionLabels}
              </span>
            </Link>
          ) : null}
        </div>
      </section>

      {showOnboarding ? (
        <section className="rounded-lg border border-teal-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">{COPY.dashboard.checklistTitle}</h2>
          <p className="mt-0.5 text-xs text-slate-500">{COPY.dashboard.checklistSubtitle}</p>
          <ol className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {checklistItems.map((step) => (
              <li key={step.key}>
                <Link
                  to={step.to}
                  className="flex items-center gap-2.5 rounded-md border border-slate-200 px-3 py-2.5 text-sm hover:bg-slate-50"
                >
                  {step.done ? (
                    <CheckCircle2
                      className="h-4 w-4 shrink-0 text-emerald-600"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  ) : (
                    <Circle
                      className="h-4 w-4 shrink-0 text-slate-300"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  )}
                  <span className={step.done ? 'text-slate-500 line-through' : 'text-slate-800'}>
                    {step.label}
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <section
        aria-label={COPY.pages.home.title}
        className="grid grid-cols-1 gap-4 sm:grid-cols-2"
      >
        <Link
          to="/items"
          className="rounded-lg border border-slate-200 bg-white p-4 transition-colors hover:border-slate-300"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">{COPY.dashboard.activeItems}</span>
            <Package className="h-4 w-4 text-slate-400" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {COPY.dashboard.activeItemsCount(activeItemsValue)}
          </p>
        </Link>

        <Link
          to="/alerts"
          className="rounded-lg border border-slate-200 bg-white p-4 transition-colors hover:border-slate-300"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">{COPY.nav.lowStock}</span>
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
            {COPY.dashboard.lowStockCombinedTitle(lowStockValue)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {COPY.dashboard.lowStockUnacknowledged(openAlertsValue)}
          </p>
        </Link>
      </section>

      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              {COPY.dashboard.recentMovementsTitle}
            </h2>
            <p className="text-xs text-slate-500">{COPY.dashboard.recentMovementsSubtitle}</p>
          </div>
          <Link
            to="/movements"
            className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800"
          >
            <span>{COPY.dashboard.viewAllMovements}</span>
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>

        {movementsQuery.isLoading ? (
          <TableSkeleton rows={5} columns={6} />
        ) : movementsList.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-xs font-medium text-slate-500">
                <tr>
                  <th scope="col" className="px-4 py-2.5 text-left">
                    {COPY.table.time}
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-left">
                    {COPY.table.sku}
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
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {movementsList.map((movement) => (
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
                      <MovementTypeBadge type={movement.type} />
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
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-4">
            <EmptyState
              icon={ArrowLeftRight}
              title={COPY.dashboard.emptyMovementsTitle}
              description={COPY.dashboard.emptyMovementsDesc}
              action={
                canWrite ? (
                  <button
                    type="button"
                    onClick={() => {
                      openRecordStock({ initialType: 'IN' });
                    }}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-md bg-teal-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-teal-800"
                  >
                    <span>{COPY.dashboard.recordFirstAction}</span>
                  </button>
                ) : undefined
              }
            />
          </div>
        )}
      </section>
    </div>
  );
}
