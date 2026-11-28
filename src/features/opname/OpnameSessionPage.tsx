import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, ArrowLeft, ClipboardCheck, Eye, XCircle } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useParams } from 'react-router-dom';
import { z } from 'zod';
import { listItems } from '../../api/endpoints/items';
import {
  cancelOpnameSession,
  getOpnameSession,
  recordOpnameCount,
} from '../../api/endpoints/opname';
import type { OpnameConflict, OpnameSessionStatus } from '../../api/types';
import { useAuth } from '../../auth/authContextStore';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { EmptyState } from '../../components/EmptyState';
import { ProblemBanner } from '../../components/ProblemBanner';
import { StatusBadge, type BadgeTone } from '../../components/StatusBadge';
import { useToast } from '../../components/toastStore';
import { formatDateTime, formatSignedDelta } from '../../utils/format';
import { OpnamePreviewDialog } from './OpnamePreviewDialog';

const SESSION_TONE: Record<OpnameSessionStatus, BadgeTone> = {
  OPEN: 'indigo',
  COMPLETED: 'emerald',
  CANCELLED: 'slate',
};

const countSchema = z.object({
  itemId: z.coerce.number().int().positive('Select an item to count.'),
  countedQty: z.coerce
    .number()
    .int('Counted quantity must be a whole number.')
    .min(0, 'Counted quantity must be 0 or greater.'),
});

type CountFormValues = z.infer<typeof countSchema>;

export function OpnameSessionPage() {
  const { id } = useParams<{ id: string }>();
  const sessionId = Number(id);
  const isValidId = Number.isInteger(sessionId) && sessionId > 0;

  const { hasRole } = useAuth();
  const isAdmin = hasRole('ADMIN');
  const canCount = hasRole('ADMIN', 'STAFF');
  const queryClient = useQueryClient();
  const { pushToast } = useToast();

  const [previewOpen, setPreviewOpen] = useState(false);
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
  const [conflicts, setConflicts] = useState<OpnameConflict[]>([]);
  const countedQtyInputRef = useRef<HTMLInputElement | null>(null);

  const sessionQuery = useQuery({
    queryKey: ['opname', 'session', sessionId],
    queryFn: () => getOpnameSession(sessionId),
    enabled: isValidId,
  });

  const activeItemsQuery = useQuery({
    queryKey: ['items', 'opname-picker'],
    queryFn: () => listItems({ active: true, limit: 100 }),
    enabled: isValidId && canCount && sessionQuery.data?.status === 'OPEN',
  });

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<CountFormValues>({
    resolver: zodResolver(countSchema),
    defaultValues: {
      itemId: 0,
      countedQty: 0,
    },
  });

  const countMutation = useMutation({
    mutationFn: (values: CountFormValues) =>
      recordOpnameCount(sessionId, values.itemId, { countedQty: values.countedQty }),
    onSuccess: (result) => {
      setConflicts((current) => current.filter((c) => c.itemId !== result.itemId));
      void queryClient.invalidateQueries({ queryKey: ['opname', 'session', sessionId] });
      pushToast(
        `Saved count (${result.countedQty}, variance ${formatSignedDelta(result.variance)}).`,
        'success',
      );
    },
  });

  const cancelMutation = useMutation({
    mutationFn: () => cancelOpnameSession(sessionId),
    onSuccess: (cancelled) => {
      void queryClient.invalidateQueries({ queryKey: ['opname'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      pushToast(`Cancelled opname session "${cancelled.name}".`, 'info');
      setCancelConfirmOpen(false);
    },
  });

  const handleConflictsDetected = useCallback((nextConflicts: OpnameConflict[]) => {
    setConflicts(nextConflicts);
  }, []);

  const startRecount = (itemId: number, currentCountedQty: number) => {
    setValue('itemId', itemId, { shouldValidate: true });
    setValue('countedQty', currentCountedQty, { shouldValidate: true });
    countedQtyInputRef.current?.focus();
    countedQtyInputRef.current?.select();
  };

  if (!isValidId) {
    return (
      <div className="space-y-4">
        <Link
          to="/opname"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>Back to opname sessions</span>
        </Link>
        <ProblemBanner error={new Error('Invalid opname session ID.')} />
      </div>
    );
  }

  const session = sessionQuery.data;
  const isOpen = session?.status === 'OPEN';
  const conflictByItemId = new Map<number, OpnameConflict>(
    conflicts.map((conflict) => [conflict.itemId, conflict]),
  );

  const countedQtyRegistration = register('countedQty');

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/opname"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>Back to opname sessions</span>
        </Link>
      </div>

      <ProblemBanner error={sessionQuery.error} />

      {sessionQuery.isLoading ? (
        <div className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-500">
          Loading opname session...
        </div>
      ) : session ? (
        <>
          <section className="rounded-lg border border-slate-200 bg-white p-5">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge tone={SESSION_TONE[session.status]}>{session.status}</StatusBadge>
                  <span className="text-xs text-slate-500">
                    Created by {session.createdBy} on {formatDateTime(session.createdAt)}
                  </span>
                </div>
                <h2 className="text-lg font-semibold tracking-tight text-slate-900">
                  {session.name}
                </h2>
                {session.completedAt ? (
                  <p className="text-xs text-slate-500">
                    Completed by {session.completedBy ?? '—'} on{' '}
                    {formatDateTime(session.completedAt)}
                  </p>
                ) : null}
              </div>

              {isOpen && canCount ? (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                  >
                    <Eye className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>Preview Completion</span>
                  </button>

                  {isAdmin ? (
                    <button
                      type="button"
                      onClick={() => {
                        cancelMutation.reset();
                        setCancelConfirmOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
                    >
                      <XCircle className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      <span>Cancel Session</span>
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
          </section>

          {conflicts.length > 0 && isOpen ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <div>
                <p className="font-medium text-rose-950">
                  {conflicts.length} item(s) have stock conflicts
                </p>
                <p className="text-xs text-rose-800">
                  Use Recount on the highlighted row(s) below before previewing and completing this
                  session.
                </p>
              </div>
            </div>
          ) : null}

          {isOpen && canCount ? (
            <section className="rounded-lg border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-semibold text-slate-900">Record Physical Count</h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Select an active item and enter the physically counted quantity.
              </p>

              <form
                onSubmit={(e) =>
                  void handleSubmit((values) => {
                    countMutation.mutate(values);
                  })(e)
                }
                className="mt-4 space-y-3"
                noValidate
              >
                <ProblemBanner error={countMutation.error} />

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                  <div className="sm:col-span-6">
                    <label
                      htmlFor="opname-item-select"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Item
                    </label>
                    <select
                      id="opname-item-select"
                      {...register('itemId')}
                      aria-invalid={Boolean(errors.itemId)}
                      className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/20 focus:outline-none"
                    >
                      <option value={0}>Select an active item...</option>
                      {(activeItemsQuery.data?.items ?? []).map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.sku} — {item.name} (System: {item.quantity} {item.unit})
                        </option>
                      ))}
                    </select>
                    {errors.itemId ? (
                      <p className="mt-1 text-xs text-rose-600">{errors.itemId.message}</p>
                    ) : null}
                  </div>

                  <div className="sm:col-span-3">
                    <label
                      htmlFor="opname-counted-qty"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Counted Qty
                    </label>
                    <input
                      id="opname-counted-qty"
                      type="number"
                      min={0}
                      step={1}
                      {...countedQtyRegistration}
                      ref={(element) => {
                        countedQtyRegistration.ref(element);
                        countedQtyInputRef.current = element;
                      }}
                      aria-invalid={Boolean(errors.countedQty)}
                      className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/20 focus:outline-none"
                    />
                    {errors.countedQty ? (
                      <p className="mt-1 text-xs text-rose-600">{errors.countedQty.message}</p>
                    ) : null}
                  </div>

                  <div className="flex items-end sm:col-span-3">
                    <button
                      type="submit"
                      disabled={countMutation.isPending}
                      className="w-full rounded-md bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {countMutation.isPending ? 'Saving...' : 'Save Count'}
                    </button>
                  </div>
                </div>
              </form>
            </section>
          ) : null}

          <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-4 py-3.5">
              <h3 className="text-sm font-semibold text-slate-900">
                Counted Items ({session.lines.length})
              </h3>
            </div>

            {session.lines.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  icon={ClipboardCheck}
                  title="No counts recorded yet"
                  description="Use the form above to record physical counts for warehouse items."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead className="bg-slate-50 text-xs font-medium text-slate-500">
                    <tr>
                      <th scope="col" className="px-4 py-2.5 text-left">
                        SKU
                      </th>
                      <th scope="col" className="px-4 py-2.5 text-left">
                        Item Name
                      </th>
                      <th scope="col" className="px-4 py-2.5 text-right">
                        System Qty
                      </th>
                      <th scope="col" className="px-4 py-2.5 text-right">
                        Counted Qty
                      </th>
                      <th scope="col" className="px-4 py-2.5 text-right">
                        Variance
                      </th>
                      <th scope="col" className="px-4 py-2.5 text-left">
                        Counted By
                      </th>
                      {isOpen && canCount ? (
                        <th scope="col" className="px-4 py-2.5 text-right">
                          Action
                        </th>
                      ) : null}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {session.lines.map((line) => {
                      const conflict = conflictByItemId.get(line.itemId);
                      return (
                        <tr
                          key={line.itemId}
                          data-conflict={conflict ? 'true' : 'false'}
                          className={
                            conflict
                              ? 'bg-rose-50 hover:bg-rose-100/70'
                              : 'hover:bg-slate-50/80'
                          }
                        >
                          <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-medium text-slate-900">
                            {line.sku}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-medium text-slate-900">{line.itemName}</p>
                            {conflict ? (
                              <p className="mt-0.5 text-xs font-medium text-rose-700">
                                Conflict: available {conflict.available}, variance{' '}
                                {formatSignedDelta(conflict.variance)}
                              </p>
                            ) : null}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right text-slate-700 tabular-nums">
                            {line.systemQty}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-medium text-slate-900 tabular-nums">
                            {line.countedQty}
                          </td>
                          <td
                            className={`whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums ${
                              line.variance > 0
                                ? 'text-emerald-600'
                                : line.variance < 0
                                  ? 'text-rose-600'
                                  : 'text-slate-500'
                            }`}
                          >
                            {formatSignedDelta(line.variance)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                            <span>{line.countedBy}</span>
                            <span className="block text-[11px] text-slate-400 tabular-nums">
                              {formatDateTime(line.countedAt)}
                            </span>
                          </td>
                          {isOpen && canCount ? (
                            <td className="whitespace-nowrap px-4 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => {
                                  startRecount(line.itemId, line.countedQty);
                                }}
                                className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                                  conflict
                                    ? 'border-rose-300 bg-white text-rose-700 hover:bg-rose-50'
                                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                                }`}
                              >
                                Recount
                              </button>
                            </td>
                          ) : null}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <OpnamePreviewDialog
            open={previewOpen}
            sessionId={session.id}
            lines={session.lines}
            onClose={() => {
              setPreviewOpen(false);
            }}
            onConflictsDetected={handleConflictsDetected}
          />

          <ConfirmDialog
            open={cancelConfirmOpen}
            title="Cancel opname session"
            description={`Cancel "${session.name}"? Recorded counts will not be applied to stock balances.`}
            confirmLabel="Cancel Session"
            tone="rose"
            isPending={cancelMutation.isPending}
            error={cancelMutation.error}
            onCancel={() => {
              setCancelConfirmOpen(false);
            }}
            onConfirm={() => {
              cancelMutation.mutate();
            }}
          />
        </>
      ) : null}
    </div>
  );
}
