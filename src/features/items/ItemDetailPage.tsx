import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowLeftRight,
  History,
  Pencil,
  Power,
  RotateCcw,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  deactivateItem,
  getItem,
  listItemAudit,
  listItemMovements,
  reactivateItem,
} from '../../api/endpoints/items';
import type { ItemAuditAction, ItemAuditResponse, MovementType } from '../../api/types';
import { useAuth } from '../../auth/authContextStore';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { EmptyState } from '../../components/EmptyState';
import { KeysetLoadMore } from '../../components/KeysetLoadMore';
import { ProblemBanner } from '../../components/ProblemBanner';
import { StatusBadge, type BadgeTone } from '../../components/StatusBadge';
import { StockStatus } from '../../components/StockStatus';
import { COPY } from '../../copy/id';
import { formatDateTime, formatSignedDelta } from '../../utils/format';
import { useRecordStock } from '../movements/recordStockStore';
import { ItemFormModal } from './ItemFormModal';

type DetailTab = 'movements' | 'audit';

const MOVEMENT_TONE: Record<MovementType, BadgeTone> = {
  IN: 'emerald',
  OUT: 'rose',
  ADJUSTMENT: 'teal',
};

const AUDIT_ACTION_TONE: Record<ItemAuditAction, BadgeTone> = {
  CREATE: 'emerald',
  UPDATE: 'teal',
  DEACTIVATE: 'rose',
  REACTIVATE: 'emerald',
};

function formatScalar(value: unknown): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  return JSON.stringify(value);
}

function buildAuditSentences(entry: ItemAuditResponse): string[] {
  if (entry.action === 'CREATE') {
    return [COPY.items.auditSentenceCreate(entry.actor)];
  }
  if (entry.action === 'DEACTIVATE') {
    return [COPY.items.auditSentenceDeactivate(entry.actor)];
  }
  if (entry.action === 'REACTIVATE') {
    return [COPY.items.auditSentenceReactivate(entry.actor)];
  }

  const sentences: string[] = [];
  for (const [field, raw] of Object.entries(entry.changes)) {
    const fieldLabel = COPY.items.auditFieldLabels[field] ?? field;
    if (Array.isArray(raw) && raw.length === 2) {
      sentences.push(
        COPY.items.auditSentenceChange(
          entry.actor,
          fieldLabel,
          formatScalar(raw[0]),
          formatScalar(raw[1]),
        ),
      );
      continue;
    }
    if (typeof raw === 'object' && raw !== null) {
      const rec = raw as Record<string, unknown>;
      if ('from' in rec && 'to' in rec) {
        sentences.push(
          COPY.items.auditSentenceChange(
            entry.actor,
            fieldLabel,
            formatScalar(rec.from),
            formatScalar(rec.to),
          ),
        );
        continue;
      }
      if ('old' in rec && 'new' in rec) {
        sentences.push(
          COPY.items.auditSentenceChange(
            entry.actor,
            fieldLabel,
            formatScalar(rec.old),
            formatScalar(rec.new),
          ),
        );
        continue;
      }
      if ('before' in rec && 'after' in rec) {
        sentences.push(
          COPY.items.auditSentenceChange(
            entry.actor,
            fieldLabel,
            formatScalar(rec.before),
            formatScalar(rec.after),
          ),
        );
        continue;
      }
    }
    sentences.push(`${entry.actor} memperbarui ${fieldLabel}: ${formatScalar(raw)}.`);
  }

  return sentences;
}

export function ItemDetailPage() {
  const { id } = useParams<{ id: string }>();
  const itemId = Number(id);
  const isValidId = Number.isInteger(itemId) && itemId > 0;

  const { hasRole } = useAuth();
  const isAdmin = hasRole('ADMIN');
  const canRecordMovement = hasRole('ADMIN', 'STAFF');
  const { openRecordStock } = useRecordStock();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<DetailTab>('movements');
  const [editOpen, setEditOpen] = useState(false);
  const [toggleConfirmOpen, setToggleConfirmOpen] = useState(false);

  const itemQuery = useQuery({
    queryKey: ['item', itemId],
    queryFn: () => getItem(itemId),
    enabled: isValidId,
  });

  const movementsQuery = useInfiniteQuery({
    queryKey: ['item', itemId, 'movements'],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => listItemMovements(itemId, { cursor: pageParam, limit: 20 }),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: isValidId && activeTab === 'movements',
  });

  const auditQuery = useInfiniteQuery({
    queryKey: ['item', itemId, 'audit'],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => listItemAudit(itemId, { cursor: pageParam, limit: 20 }),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: isValidId && activeTab === 'audit',
  });

  const toggleActiveMutation = useMutation({
    mutationFn: async (currentlyActive: boolean) =>
      currentlyActive ? deactivateItem(itemId) : reactivateItem(itemId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['item', itemId] });
      void queryClient.invalidateQueries({ queryKey: ['item', itemId, 'audit'] });
      void queryClient.invalidateQueries({ queryKey: ['items'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setToggleConfirmOpen(false);
    },
  });

  if (!isValidId) {
    return (
      <div className="space-y-4">
        <Link
          to="/items"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          <span>{COPY.common.backToItems}</span>
        </Link>
        <ProblemBanner error={new Error(COPY.items.detailInvalidId)} />
      </div>
    );
  }

  const item = itemQuery.data;
  const movements = movementsQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const audits = auditQuery.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/items"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>{COPY.common.backToItems}</span>
        </Link>
      </div>

      <ProblemBanner error={itemQuery.error} />

      {itemQuery.isLoading ? (
        <div className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-500">
          {COPY.common.loading}
        </div>
      ) : item ? (
        <>
          <section className="rounded-lg border border-slate-200 bg-white p-5">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-medium text-slate-500">{item.sku}</span>
                  <StockStatus
                    active={item.active}
                    quantity={item.quantity}
                    lowStock={item.lowStock}
                  />
                </div>
                <h2 className="text-lg font-semibold tracking-tight text-slate-900">{item.name}</h2>
              </div>

              {canRecordMovement || isAdmin ? (
                <div className="flex flex-wrap items-center gap-2">
                  {canRecordMovement ? (
                    <button
                      type="button"
                      onClick={() => {
                        openRecordStock({ item, initialType: 'IN' });
                      }}
                      disabled={!item.active}
                      title={
                        item.active
                          ? COPY.items.recordMovementAction
                          : COPY.items.recordDisabledHint
                      }
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-md bg-teal-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <ArrowLeftRight
                        className="h-3.5 w-3.5"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <span>{COPY.items.recordMovementAction}</span>
                    </button>
                  ) : null}

                  {isAdmin ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setEditOpen(true);
                        }}
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                      >
                        <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        <span>{COPY.items.editAction}</span>
                      </button>

                      {item.active ? (
                        <button
                          type="button"
                          onClick={() => {
                            toggleActiveMutation.reset();
                            setToggleConfirmOpen(true);
                          }}
                          className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
                        >
                          <Power className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                          <span>{COPY.items.deactivateAction}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            toggleActiveMutation.reset();
                            setToggleConfirmOpen(true);
                          }}
                          className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
                        >
                          <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                          <span>{COPY.items.reactivateAction}</span>
                        </button>
                      )}
                    </>
                  ) : null}
                </div>
              ) : null}
            </div>

            <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-slate-200 pt-4 sm:grid-cols-4">
              <div>
                <dt className="text-xs font-medium text-slate-500">{COPY.items.currentStock}</dt>
                <dd className="mt-1 text-xl font-semibold text-slate-900 tabular-nums">
                  {item.quantity}{' '}
                  <span className="text-xs font-normal text-slate-500">{item.unit}</span>
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">{COPY.table.reorderLevel}</dt>
                <dd className="mt-1 text-xl font-semibold text-slate-900 tabular-nums">
                  {item.reorderLevel}{' '}
                  <span className="text-xs font-normal text-slate-500">{item.unit}</span>
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">{COPY.items.created}</dt>
                <dd className="mt-1 text-sm text-slate-700 tabular-nums">
                  {formatDateTime(item.createdAt)}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">{COPY.items.updated}</dt>
                <dd className="mt-1 text-sm text-slate-700 tabular-nums">
                  {formatDateTime(item.updatedAt)}
                </dd>
              </div>
            </dl>
          </section>

          <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-4">
              <div role="tablist" aria-label={COPY.items.tabListAria} className="flex gap-6">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'movements'}
                  onClick={() => {
                    setActiveTab('movements');
                  }}
                  className={`border-b-2 py-3 text-sm font-medium transition-colors ${
                    activeTab === 'movements'
                      ? 'border-teal-700 text-teal-800'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {COPY.items.tabMovements}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'audit'}
                  onClick={() => {
                    setActiveTab('audit');
                  }}
                  className={`border-b-2 py-3 text-sm font-medium transition-colors ${
                    activeTab === 'audit'
                      ? 'border-teal-700 text-teal-800'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {COPY.items.tabAudit}
                </button>
              </div>
            </div>

            {activeTab === 'movements' ? (
              <div>
                {movementsQuery.error ? (
                  <div className="p-4">
                    <ProblemBanner error={movementsQuery.error} />
                  </div>
                ) : movementsQuery.isLoading ? (
                  <div className="p-6 text-sm text-slate-500">{COPY.common.loading}</div>
                ) : movements.length === 0 ? (
                  <div className="p-4">
                    <EmptyState
                      icon={ArrowLeftRight}
                      title={COPY.items.emptyItemMovementsTitle}
                      description={COPY.items.emptyItemMovementsDesc}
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
                              {COPY.table.reference}
                            </th>
                            <th scope="col" className="px-4 py-2.5 text-left">
                              {COPY.table.reason}
                            </th>
                            {canRecordMovement ? (
                              <th scope="col" className="px-4 py-2.5 text-right">
                                {COPY.table.action}
                              </th>
                            ) : null}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 bg-white">
                          {movements.map((movement) => (
                            <tr key={movement.id} className="hover:bg-slate-50/80">
                              <td className="whitespace-nowrap px-4 py-2.5 text-xs text-slate-600 tabular-nums">
                                {formatDateTime(movement.createdAt)}
                              </td>
                              <td className="whitespace-nowrap px-4 py-2.5">
                                <StatusBadge tone={MOVEMENT_TONE[movement.type]}>
                                  {COPY.movementTypes[movement.type]}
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
                              {canRecordMovement ? (
                                <td className="whitespace-nowrap px-4 py-2.5 text-right">
                                  <button
                                    type="button"
                                    disabled={!item.active}
                                    onClick={() => {
                                      openRecordStock({
                                        item,
                                        initialType: 'ADJUSTMENT',
                                        correctionOfId: movement.id,
                                      });
                                    }}
                                    className="min-h-8 rounded border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                                  >
                                    {COPY.movements.correctionAction}
                                  </button>
                                </td>
                              ) : null}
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
            ) : (
              <div>
                {auditQuery.error ? (
                  <div className="p-4">
                    <ProblemBanner error={auditQuery.error} />
                  </div>
                ) : auditQuery.isLoading ? (
                  <div className="p-6 text-sm text-slate-500">{COPY.common.loading}</div>
                ) : audits.length === 0 ? (
                  <div className="p-4">
                    <EmptyState
                      icon={History}
                      title={COPY.items.emptyAuditTitle}
                      description={COPY.items.emptyAuditDesc}
                    />
                  </div>
                ) : (
                  <>
                    <ul className="divide-y divide-slate-200">
                      {audits.map((entry) => {
                        const sentences = buildAuditSentences(entry);
                        return (
                          <li key={entry.id} className="px-4 py-3.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <StatusBadge tone={AUDIT_ACTION_TONE[entry.action]}>
                                  {COPY.auditActions[entry.action]}
                                </StatusBadge>
                                <span className="text-xs font-medium text-slate-700">
                                  {entry.actor}
                                </span>
                              </div>
                              <span className="text-xs text-slate-500 tabular-nums">
                                {formatDateTime(entry.createdAt)}
                              </span>
                            </div>
                            {sentences.length > 0 ? (
                              <ul className="mt-2 space-y-1 text-sm text-slate-700">
                                {sentences.map((sentence) => (
                                  <li key={sentence}>{sentence}</li>
                                ))}
                              </ul>
                            ) : null}
                          </li>
                        );
                      })}
                    </ul>
                    <KeysetLoadMore
                      hasNextPage={auditQuery.hasNextPage}
                      isFetchingNextPage={auditQuery.isFetchingNextPage}
                      onLoadMore={() => {
                        void auditQuery.fetchNextPage();
                      }}
                      itemCount={audits.length}
                    />
                  </>
                )}
              </div>
            )}
          </section>

          <ItemFormModal
            open={editOpen}
            item={item}
            onClose={() => {
              setEditOpen(false);
            }}
          />

          <ConfirmDialog
            open={toggleConfirmOpen}
            title={item.active ? COPY.items.deactivateTitle : COPY.items.reactivateTitle}
            description={
              item.active
                ? COPY.items.deactivateDesc(item.sku)
                : COPY.items.reactivateDesc(item.sku)
            }
            confirmLabel={item.active ? COPY.items.deactivateAction : COPY.items.reactivateAction}
            tone={item.active ? 'rose' : 'teal'}
            isPending={toggleActiveMutation.isPending}
            error={toggleActiveMutation.error}
            onCancel={() => {
              setToggleConfirmOpen(false);
            }}
            onConfirm={() => {
              toggleActiveMutation.mutate(item.active);
            }}
          />
        </>
      ) : null}
    </div>
  );
}
