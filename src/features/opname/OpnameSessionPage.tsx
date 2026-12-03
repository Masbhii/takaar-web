import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  EyeOff,
  MoreVertical,
  Search,
  XCircle,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ApiError } from '../../api/client';
import { listItems } from '../../api/endpoints/items';
import {
  cancelOpnameSession,
  completeOpnameSession,
  getOpnameSession,
  previewOpnameSession,
  recordOpnameCount,
} from '../../api/endpoints/opname';
import type {
  OpnameConflict,
  OpnameCountLine,
  OpnameSessionStatus,
} from '../../api/types';
import { useAuth } from '../../auth/authContextStore';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { EmptyState } from '../../components/EmptyState';
import { ProblemBanner } from '../../components/ProblemBanner';
import { StatusBadge, type BadgeTone } from '../../components/StatusBadge';
import { useToast } from '../../components/toastStore';
import { COPY } from '../../copy/id';
import { formatDateTime, formatSignedDelta } from '../../utils/format';

type WizardStep = 'count' | 'review' | 'done';
type CountFilter = 'all' | 'uncounted' | 'counted' | 'variance';

const SESSION_TONE: Record<OpnameSessionStatus, BadgeTone> = {
  OPEN: 'teal',
  COMPLETED: 'emerald',
  CANCELLED: 'slate',
};

interface OpnameRowModel {
  itemId: number;
  sku: string;
  name: string;
  unit: string;
  systemQty: number;
  line: OpnameCountLine | null;
}

export function OpnameSessionPage() {
  const { id } = useParams<{ id: string }>();
  const sessionId = Number(id);
  const isValidId = Number.isInteger(sessionId) && sessionId > 0;

  const { user, hasRole } = useAuth();
  const isAdmin = hasRole('ADMIN');
  const canCount = hasRole('ADMIN', 'STAFF');
  const queryClient = useQueryClient();
  const { pushToast } = useToast();

  const [step, setStep] = useState<WizardStep>('count');
  const [searchQuery, setSearchQuery] = useState('');
  const [countFilter, setCountFilter] = useState<CountFilter>('all');
  // D28: Blind count active by default for STAFF
  const [blindCount, setBlindCount] = useState<boolean>(() => user?.role === 'STAFF');
  const [draftValues, setDraftValues] = useState<Record<number, string>>({});
  const [savingItemId, setSavingItemId] = useState<number | null>(null);
  const [conflicts, setConflicts] = useState<OpnameConflict[]>([]);
  const [secondaryMenuOpen, setSecondaryMenuOpen] = useState(false);
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
  const [completeConfirmOpen, setCompleteConfirmOpen] = useState(false);

  const sessionQuery = useQuery({
    queryKey: ['opname', 'session', sessionId],
    queryFn: () => getOpnameSession(sessionId),
    enabled: isValidId,
  });

  const activeItemsQuery = useQuery({
    queryKey: ['items', 'opname-workspace'],
    queryFn: () => listItems({ active: true, limit: 100 }),
    enabled: isValidId && sessionQuery.data?.status === 'OPEN',
  });

  const previewQuery = useQuery({
    queryKey: ['opname', 'session', sessionId, 'preview'],
    queryFn: () => previewOpnameSession(sessionId),
    enabled: isValidId && step === 'review' && sessionQuery.data?.status === 'OPEN' && canCount,
    staleTime: 0,
  });

  const countMutation = useMutation({
    mutationFn: async (input: { itemId: number; itemName: string; countedQty: number }) => {
      const response = await recordOpnameCount(sessionId, input.itemId, {
        countedQty: input.countedQty,
      });
      return { response, itemName: input.itemName };
    },
    onMutate: ({ itemId }) => {
      setSavingItemId(itemId);
    },
    onSuccess: ({ response, itemName }) => {
      setConflicts((current) => current.filter((c) => c.itemId !== response.itemId));
      void queryClient.invalidateQueries({ queryKey: ['opname', 'session', sessionId] });
      pushToast(
        COPY.opname.countSavedToast(
          itemName,
          response.countedQty,
          formatSignedDelta(response.variance),
        ),
        'success',
      );
    },
    onSettled: () => {
      setSavingItemId(null);
    },
  });

  const completeMutation = useMutation({
    mutationFn: () => completeOpnameSession(sessionId),
    onSuccess: (result) => {
      setConflicts([]);
      setCompleteConfirmOpen(false);
      setStep('done');
      void queryClient.invalidateQueries({ queryKey: ['opname'] });
      void queryClient.invalidateQueries({ queryKey: ['items'] });
      void queryClient.invalidateQueries({ queryKey: ['movements'] });
      void queryClient.invalidateQueries({ queryKey: ['alerts'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      pushToast(
        COPY.opname.completedToast(result.session.name, result.adjustments.length),
        'success',
      );
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === 'OPNAME_CONFLICT') {
        setConflicts(error.conflicts);
        setCompleteConfirmOpen(false);
      }
    },
  });

  const cancelMutation = useMutation({
    mutationFn: () => cancelOpnameSession(sessionId),
    onSuccess: (cancelled) => {
      void queryClient.invalidateQueries({ queryKey: ['opname'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      pushToast(COPY.opname.cancelledToast(cancelled.name), 'info');
      setCancelConfirmOpen(false);
      setSecondaryMenuOpen(false);
    },
  });

  if (!isValidId) {
    return (
      <div className="space-y-4">
        <Link
          to="/opname"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>{COPY.common.backToOpname}</span>
        </Link>
        <ProblemBanner error={new Error(COPY.opname.invalidId)} />
      </div>
    );
  }

  const session = sessionQuery.data;
  const isOpen = session?.status === 'OPEN';
  const effectiveStep: WizardStep = !session
    ? 'count'
    : session.status !== 'OPEN'
      ? 'done'
      : step;

  const lineByItemId = new Map<number, OpnameCountLine>(
    (session?.lines ?? []).map((line) => [line.itemId, line]),
  );

  // Merge all active items with any already-counted lines
  const rowsMap = new Map<number, OpnameRowModel>();
  for (const item of activeItemsQuery.data?.items ?? []) {
    const line = lineByItemId.get(item.id) ?? null;
    rowsMap.set(item.id, {
      itemId: item.id,
      sku: item.sku,
      name: item.name,
      unit: item.unit,
      systemQty: line ? line.systemQty : item.quantity,
      line,
    });
  }
  for (const line of session?.lines ?? []) {
    if (!rowsMap.has(line.itemId)) {
      rowsMap.set(line.itemId, {
        itemId: line.itemId,
        sku: line.sku,
        name: line.itemName,
        unit: '',
        systemQty: line.systemQty,
        line,
      });
    }
  }

  const allRows = Array.from(rowsMap.values());
  const totalCount = allRows.length;
  const countedCount = allRows.filter((row) => row.line !== null).length;
  const progressPercent = totalCount > 0 ? Math.round((countedCount / totalCount) * 100) : 0;

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const visibleRows = allRows.filter((row) => {
    if (
      normalizedQuery &&
      !row.sku.toLowerCase().includes(normalizedQuery) &&
      !row.name.toLowerCase().includes(normalizedQuery)
    ) {
      return false;
    }
    if (countFilter === 'uncounted') return row.line === null;
    if (countFilter === 'counted') return row.line !== null;
    if (countFilter === 'variance') return row.line !== null && row.line.variance !== 0;
    return true;
  });

  const activeConflicts =
    previewQuery.data && previewQuery.data.conflicts.length > 0
      ? previewQuery.data.conflicts
      : conflicts;
  const conflictByItemId = new Map<number, OpnameConflict>(
    activeConflicts.map((c) => [c.itemId, c]),
  );

  const handleSaveRow = (row: OpnameRowModel) => {
    const raw = draftValues[row.itemId] ?? (row.line ? String(row.line.countedQty) : '');
    if (raw.trim() === '') return;
    const parsed = Number(raw);
    if (!Number.isInteger(parsed) || parsed < 0) return;
    countMutation.mutate({ itemId: row.itemId, itemName: row.name, countedQty: parsed });
  };

  const wizardSteps: Array<{ key: 'start' | WizardStep; label: string; number: number }> = [
    { key: 'start', label: COPY.opname.steps.start, number: 1 },
    { key: 'count', label: COPY.opname.steps.count, number: 2 },
    { key: 'review', label: COPY.opname.steps.review, number: 3 },
    { key: 'done', label: COPY.opname.steps.done, number: 4 },
  ];

  const activeStepNumber =
    effectiveStep === 'count' ? 2 : effectiveStep === 'review' ? 3 : 4;

  const preview = previewQuery.data;
  const canComplete =
    isAdmin &&
    Boolean(preview?.canComplete) &&
    activeConflicts.length === 0 &&
    (session?.lines.length ?? 0) > 0;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <Link
          to="/opname"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>{COPY.common.backToOpname}</span>
        </Link>

        {isOpen && isAdmin ? (
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setSecondaryMenuOpen((prev) => !prev);
              }}
              aria-expanded={secondaryMenuOpen}
              aria-label={COPY.opname.moreActions}
              className="inline-flex min-h-9 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              <MoreVertical className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>{COPY.opname.moreActions}</span>
            </button>
            {secondaryMenuOpen ? (
              <div className="absolute right-0 z-20 mt-1 w-44 rounded-md border border-slate-200 bg-white p-1 shadow-sm">
                <button
                  type="button"
                  onClick={() => {
                    cancelMutation.reset();
                    setSecondaryMenuOpen(false);
                    setCancelConfirmOpen(true);
                  }}
                  className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-xs font-medium text-rose-700 hover:bg-rose-50"
                >
                  <XCircle className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>{COPY.opname.cancelButton}</span>
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      <ProblemBanner error={sessionQuery.error} />

      {sessionQuery.isLoading ? (
        <div className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-500">
          {COPY.common.loading}
        </div>
      ) : session ? (
        <>
          <section className="rounded-lg border border-slate-200 bg-white p-5">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge tone={SESSION_TONE[session.status]}>
                    {COPY.opnameStatus[session.status]}
                  </StatusBadge>
                  <span className="text-xs text-slate-500">
                    {COPY.dashboard.startedBy(session.createdBy, formatDateTime(session.createdAt))}
                  </span>
                </div>
                <h2 className="mt-1 text-lg font-semibold tracking-tight text-slate-900">
                  {session.name}
                </h2>
              </div>

              <ol aria-label="Langkah hitung stok" className="flex items-center gap-2 text-xs">
                {wizardSteps.map((ws) => {
                  const completed = ws.number < activeStepNumber;
                  const current = ws.number === activeStepNumber;
                  return (
                    <li key={ws.key} className="flex items-center gap-1.5">
                      <span
                        className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums ${
                          completed
                            ? 'bg-emerald-600 text-white'
                            : current
                              ? 'bg-teal-700 text-white'
                              : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {completed ? <Check className="h-3.5 w-3.5" strokeWidth={2.5} /> : ws.number}
                      </span>
                      <span
                        className={
                          current
                            ? 'font-semibold text-slate-900'
                            : completed
                              ? 'text-slate-700'
                              : 'text-slate-400'
                        }
                      >
                        {ws.label}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </div>

            {isOpen ? (
              <div className="mt-4 border-t border-slate-200 pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-slate-700 tabular-nums">
                    {COPY.opname.progressCounter(countedCount, totalCount)}
                  </span>
                  <span className="text-slate-500 tabular-nums">{progressPercent}%</span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-teal-700 transition-all"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>
            ) : null}
          </section>

          {effectiveStep === 'count' && isOpen ? (
            <section className="space-y-4">
              {activeConflicts.length > 0 ? (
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
                      {COPY.opname.conflictBannerTitle(activeConflicts.length)}
                    </p>
                    <p className="text-xs text-rose-800">{COPY.opname.conflictBannerDesc}</p>
                  </div>
                </div>
              ) : null}

              <ProblemBanner error={countMutation.error} />

              <div className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
                <div className="relative flex-1 sm:max-w-sm">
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
                    placeholder={COPY.opname.searchItemsPlaceholder}
                    aria-label={COPY.opname.searchItemsAria}
                    className="block min-h-11 w-full rounded-md border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none"
                  />
                </div>

                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={blindCount}
                    onChange={(event) => {
                      setBlindCount(event.target.checked);
                    }}
                    className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                  />
                  {blindCount ? (
                    <EyeOff className="h-3.5 w-3.5 text-slate-500" strokeWidth={1.75} />
                  ) : (
                    <Eye className="h-3.5 w-3.5 text-slate-500" strokeWidth={1.75} />
                  )}
                  <span>{COPY.opname.blindCountToggle}</span>
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div role="group" aria-label="Saring barang hitung" className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { key: 'all', label: COPY.opname.filterAll },
                      { key: 'uncounted', label: COPY.opname.filterUncounted },
                      { key: 'counted', label: COPY.opname.filterCounted },
                      { key: 'variance', label: COPY.opname.filterVariance },
                    ] as const
                  ).map((option) => (
                    <button
                      key={option.key}
                      type="button"
                      onClick={() => {
                        setCountFilter(option.key);
                      }}
                      aria-pressed={countFilter === option.key}
                      className={`min-h-9 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                        countFilter === option.key
                          ? 'border-teal-700 bg-teal-50 text-teal-800'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>

                {canCount ? (
                  <button
                    type="button"
                    onClick={() => {
                      setStep('review');
                    }}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                  >
                    <span>{COPY.opname.nextToReview}</span>
                    <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                ) : null}
              </div>

              <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                {activeItemsQuery.isLoading ? (
                  <div className="p-6 text-sm text-slate-500">{COPY.common.loading}</div>
                ) : visibleRows.length === 0 ? (
                  <div className="p-4">
                    <EmptyState icon={ClipboardCheck} title={COPY.opname.emptyItemsToCount} />
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200 text-sm">
                      <thead className="bg-slate-50 text-xs font-medium text-slate-500">
                        <tr>
                          <th scope="col" className="px-4 py-2.5 text-left">
                            {COPY.table.item}
                          </th>
                          <th scope="col" className="px-4 py-2.5 text-right">
                            {COPY.table.systemQty}
                          </th>
                          <th scope="col" className="px-4 py-2.5 text-right">
                            {COPY.table.countedQty}
                          </th>
                          <th scope="col" className="px-4 py-2.5 text-right">
                            {COPY.table.variance}
                          </th>
                          <th scope="col" className="px-4 py-2.5 text-left">
                            {COPY.table.status}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 bg-white">
                        {visibleRows.map((row) => {
                          const conflict = conflictByItemId.get(row.itemId);
                          const isCounted = row.line !== null;
                          const hideSystem = blindCount && !isCounted;
                          const draftValue =
                            draftValues[row.itemId] ?? (row.line ? String(row.line.countedQty) : '');
                          const isSaving = savingItemId === row.itemId;

                          return (
                            <tr
                              key={row.itemId}
                              data-conflict={conflict ? 'true' : 'false'}
                              className={
                                conflict
                                  ? 'bg-rose-50 hover:bg-rose-100/70'
                                  : isCounted
                                    ? 'bg-emerald-50/20 hover:bg-slate-50/80'
                                    : 'hover:bg-slate-50/80'
                              }
                            >
                              <td className="px-4 py-3">
                                <p className="font-medium text-slate-900">{row.name}</p>
                                <p className="font-mono text-xs text-slate-500">
                                  {row.sku}
                                  {row.unit ? ` · ${row.unit}` : ''}
                                </p>
                                {conflict ? (
                                  <p className="mt-1 text-xs font-medium text-rose-700">
                                    {COPY.opname.conflictRowNote(
                                      conflict.available,
                                      formatSignedDelta(conflict.variance),
                                    )}
                                  </p>
                                ) : null}
                              </td>

                              <td className="whitespace-nowrap px-4 py-3 text-right text-slate-700 tabular-nums">
                                {hideSystem ? (
                                  <span className="text-xs text-slate-400">
                                    {COPY.opname.blindCountHidden}
                                  </span>
                                ) : (
                                  row.systemQty
                                )}
                              </td>

                              <td className="whitespace-nowrap px-4 py-3 text-right">
                                {canCount ? (
                                  <div className="inline-flex items-center justify-end gap-1.5">
                                    <input
                                      type="number"
                                      inputMode="numeric"
                                      min={0}
                                      step={1}
                                      value={draftValue}
                                      onChange={(event) => {
                                        const value = event.target.value;
                                        setDraftValues((prev) => ({
                                          ...prev,
                                          [row.itemId]: value,
                                        }));
                                      }}
                                      onKeyDown={(event) => {
                                        if (event.key === 'Enter') {
                                          event.preventDefault();
                                          handleSaveRow(row);
                                        }
                                      }}
                                      aria-label={COPY.opname.rowInputAria(row.name)}
                                      className="min-h-10 w-24 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-right text-sm text-slate-900 tabular-nums focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none"
                                    />
                                    <button
                                      type="button"
                                      disabled={isSaving || draftValue.trim() === ''}
                                      onClick={() => {
                                        handleSaveRow(row);
                                      }}
                                      className="min-h-10 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                      {isSaving
                                        ? COPY.opname.savingRowButton
                                        : COPY.opname.saveRowButton}
                                    </button>
                                  </div>
                                ) : (
                                  <span className="tabular-nums">
                                    {row.line ? row.line.countedQty : '—'}
                                  </span>
                                )}
                              </td>

                              <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums">
                                {row.line ? (
                                  <span
                                    className={
                                      row.line.variance > 0
                                        ? 'text-emerald-600'
                                        : row.line.variance < 0
                                          ? 'text-rose-600'
                                          : 'text-slate-500'
                                    }
                                  >
                                    {formatSignedDelta(row.line.variance)}
                                  </span>
                                ) : (
                                  <span className="text-slate-400">—</span>
                                )}
                              </td>

                              <td className="whitespace-nowrap px-4 py-3">
                                {isCounted ? (
                                  <StatusBadge tone="emerald">
                                    <Check className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
                                    <span>{COPY.opname.countedBadge}</span>
                                  </StatusBadge>
                                ) : (
                                  <StatusBadge tone="slate">{COPY.opname.uncountedBadge}</StatusBadge>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </section>
          ) : effectiveStep === 'review' && isOpen ? (
            <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-base font-semibold text-slate-900">{COPY.opname.reviewTitle}</h3>
                <button
                  type="button"
                  onClick={() => {
                    setStep('count');
                  }}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>{COPY.opname.backToCount}</span>
                </button>
              </div>

              <ProblemBanner error={previewQuery.error} />
              <ProblemBanner error={completeMutation.error} />

              {session.lines.length === 0 ? (
                <div className="rounded-md border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                  {COPY.opname.reviewZeroCounted}
                </div>
              ) : previewQuery.isLoading ? (
                <p className="text-sm text-slate-500">{COPY.opname.reviewLoading}</p>
              ) : preview ? (
                <>
                  {activeConflicts.length > 0 ? (
                    <div
                      role="alert"
                      className="space-y-2 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900"
                    >
                      <p className="font-semibold text-rose-950">
                        {COPY.opname.previewBlockedTitle(activeConflicts.length)}
                      </p>
                      <ul className="list-disc space-y-1 pl-5 text-xs text-rose-800">
                        {activeConflicts.map((conflict) => {
                          const line = lineByItemId.get(conflict.itemId);
                          const label = line ? line.itemName : `Barang #${conflict.itemId}`;
                          return (
                            <li key={conflict.itemId}>
                              {COPY.opname.reviewConflictSentence(
                                label,
                                conflict.available,
                                Math.abs(conflict.variance),
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ) : (
                    <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <div>
                        <p className="font-semibold text-emerald-950">
                          {COPY.opname.previewReadyTitle}
                        </p>
                        <p className="mt-0.5 text-xs text-emerald-800">
                          {preview.adjustments.length > 0
                            ? COPY.opname.reviewWillChange(preview.adjustments.length)
                            : COPY.opname.reviewNoChanges}
                        </p>
                      </div>
                    </div>
                  )}

                  {preview.adjustments.length > 0 ? (
                    <ul className="divide-y divide-slate-200 rounded-md border border-slate-200">
                      {preview.adjustments.map((adj) => {
                        const line = lineByItemId.get(adj.itemId);
                        const sentence = line
                          ? adj.delta >= 0
                            ? COPY.opname.reviewLineIncrease(
                                line.itemName,
                                line.sku,
                                line.systemQty,
                                line.countedQty,
                                adj.delta,
                              )
                            : COPY.opname.reviewLineDecrease(
                                line.itemName,
                                line.sku,
                                line.systemQty,
                                line.countedQty,
                                Math.abs(adj.delta),
                              )
                          : `Barang #${adj.itemId}: perubahan ${formatSignedDelta(adj.delta)}.`;

                        return (
                          <li key={adj.itemId} className="px-4 py-3 text-sm text-slate-800">
                            {sentence}
                          </li>
                        );
                      })}
                    </ul>
                  ) : null}

                  {totalCount > preview.adjustments.length ? (
                    <p className="text-xs text-slate-500">
                      {COPY.opname.reviewUnchangedNote(totalCount - preview.adjustments.length)}
                    </p>
                  ) : null}

                  <div className="flex flex-col justify-between gap-3 border-t border-slate-200 pt-4 sm:flex-row sm:items-center">
                    {!isAdmin ? (
                      <p className="text-xs font-medium text-amber-800">
                        {COPY.opname.staffCannotComplete}
                      </p>
                    ) : (
                      <span />
                    )}

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setStep('count');
                        }}
                        className="min-h-11 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                      >
                        {COPY.opname.backToCount}
                      </button>

                      {isAdmin ? (
                        <button
                          type="button"
                          disabled={!canComplete || completeMutation.isPending}
                          onClick={() => {
                            setCompleteConfirmOpen(true);
                          }}
                          className="min-h-11 rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {COPY.opname.completeButton}
                        </button>
                      ) : null}
                    </div>
                  </div>
                </>
              ) : null}
            </section>
          ) : (
            <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
              {session.status === 'COMPLETED' ? (
                <div className="flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4">
                  <CheckCircle2
                    className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <div>
                    <h3 className="text-sm font-semibold text-emerald-950">
                      {COPY.opname.doneTitle}
                    </h3>
                    <p className="mt-0.5 text-xs text-emerald-800">
                      {COPY.opname.doneDesc(
                        session.completedBy ?? '—',
                        session.completedAt ? formatDateTime(session.completedAt) : '—',
                      )}
                    </p>
                    <Link
                      to="/movements"
                      className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-teal-800 hover:underline"
                    >
                      <span>{COPY.opname.viewHistoryLink}</span>
                      <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <h3 className="text-sm font-semibold text-slate-900">
                    {COPY.opname.cancelledTitle}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-600">{COPY.opname.cancelledDesc}</p>
                </div>
              )}

              {session.lines.length > 0 ? (
                <div className="overflow-x-auto rounded-md border border-slate-200">
                  <table className="min-w-full divide-y divide-slate-200 text-sm">
                    <thead className="bg-slate-50 text-xs font-medium text-slate-500">
                      <tr>
                        <th scope="col" className="px-4 py-2.5 text-left">
                          {COPY.table.item}
                        </th>
                        <th scope="col" className="px-4 py-2.5 text-right">
                          {COPY.table.systemQty}
                        </th>
                        <th scope="col" className="px-4 py-2.5 text-right">
                          {COPY.table.countedQty}
                        </th>
                        <th scope="col" className="px-4 py-2.5 text-right">
                          {COPY.table.variance}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white">
                      {session.lines.map((line) => (
                        <tr key={line.itemId}>
                          <td className="px-4 py-2.5">
                            <p className="font-medium text-slate-900">{line.itemName}</p>
                            <p className="font-mono text-xs text-slate-500">{line.sku}</p>
                          </td>
                          <td className="px-4 py-2.5 text-right text-slate-700 tabular-nums">
                            {line.systemQty}
                          </td>
                          <td className="px-4 py-2.5 text-right font-medium text-slate-900 tabular-nums">
                            {line.countedQty}
                          </td>
                          <td
                            className={`px-4 py-2.5 text-right font-semibold tabular-nums ${
                              line.variance > 0
                                ? 'text-emerald-600'
                                : line.variance < 0
                                  ? 'text-rose-600'
                                  : 'text-slate-500'
                            }`}
                          >
                            {formatSignedDelta(line.variance)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </section>
          )}

          <ConfirmDialog
            open={completeConfirmOpen}
            title={COPY.opname.completeConfirmTitle}
            description={COPY.opname.completeConfirmDesc(preview?.adjustments.length ?? 0)}
            confirmLabel={COPY.opname.completeButton}
            isPending={completeMutation.isPending}
            error={completeMutation.error}
            onCancel={() => {
              setCompleteConfirmOpen(false);
            }}
            onConfirm={() => {
              completeMutation.mutate();
            }}
          />

          <ConfirmDialog
            open={cancelConfirmOpen}
            title={COPY.opname.cancelDialogTitle}
            description={COPY.opname.cancelDialogDesc(session.name)}
            confirmLabel={COPY.opname.cancelButton}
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
