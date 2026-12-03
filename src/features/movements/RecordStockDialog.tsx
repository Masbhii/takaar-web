import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  Minus,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { ApiError } from '../../api/client';
import { getItem, listItems } from '../../api/endpoints/items';
import { createItemMovement } from '../../api/endpoints/movements';
import type { CreateMovementRequest, ItemResponse, MovementType } from '../../api/types';
import { ModalDialog } from '../../components/ModalDialog';
import { ProblemBanner } from '../../components/ProblemBanner';
import { useToast } from '../../components/toastStore';
import { COPY } from '../../copy/id';
import { formatSignedDelta } from '../../utils/format';
import type { RecordStockRequest } from './recordStockStore';

const movementSchema = z
  .object({
    type: z.enum(['IN', 'OUT', 'ADJUSTMENT']),
    quantity: z.coerce
      .number()
      .refine((val) => Number.isFinite(val) && Number.isInteger(val), COPY.movements.quantityIntError),
    reference: z.string().trim().max(100, COPY.movements.referenceMax),
    reason: z.string().trim().max(500, COPY.movements.reasonMax),
  })
  .superRefine((data, ctx) => {
    if (data.type === 'ADJUSTMENT') {
      if (data.quantity === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['quantity'],
          message: COPY.movements.quantityNonZeroError,
        });
      }
    } else if (data.quantity <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['quantity'],
        message: COPY.movements.quantityPositiveError,
      });
    }
  });

type MovementFormValues = z.infer<typeof movementSchema>;

function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `takaar-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

function buildPayload(values: MovementFormValues): CreateMovementRequest {
  const payload: CreateMovementRequest = {
    type: values.type,
    quantity: values.quantity,
  };
  if (values.reason.length > 0) {
    payload.reason = values.reason;
  }
  if (values.reference.length > 0) {
    payload.reference = values.reference;
  }
  return payload;
}

interface RecordStockDialogProps {
  open: boolean;
  request: RecordStockRequest | null;
  onClose: () => void;
  onReopen: (nextRequest?: RecordStockRequest) => void;
}

export function RecordStockDialog({
  open,
  request,
  onClose,
  onReopen,
}: RecordStockDialogProps) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { pushToast } = useToast();

  const [selectedItem, setSelectedItem] = useState<ItemResponse | null>(request?.item ?? null);
  const [searchText, setSearchText] = useState('');
  const [selectedChip, setSelectedChip] = useState<string>('');
  const [submitError, setSubmitError] = useState<unknown>(null);
  const [isRetryableNetworkError, setIsRetryableNetworkError] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => generateIdempotencyKey());
  const lastSignatureRef = useRef<string>('');
  const reasonInputRef = useRef<HTMLInputElement | null>(null);

  const isCorrection = request?.initialType === 'ADJUSTMENT' || Boolean(request?.correctionOfId);
  const initialType: MovementType = isCorrection
    ? 'ADJUSTMENT'
    : (request?.initialType ?? 'IN');

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    setError,
    formState: { errors },
  } = useForm<MovementFormValues>({
    resolver: zodResolver(movementSchema),
    defaultValues: {
      type: initialType,
      quantity: isCorrection ? -1 : 1,
      reference: '',
      reason: request?.initialReason ?? '',
    },
  });

  const watchedType = watch('type');
  const watchedQuantity = watch('quantity');
  const watchedReference = watch('reference');
  const watchedReason = watch('reason');

  const fetchItemQuery = useQuery({
    queryKey: ['item', request?.itemId ?? 0],
    queryFn: () => getItem(request?.itemId ?? 0),
    enabled: open && !request?.item && Boolean(request?.itemId),
  });

  const searchItemsQuery = useQuery({
    queryKey: ['items', 'record-stock-search', searchText.trim()],
    queryFn: () =>
      listItems({
        active: true,
        q: searchText.trim() || undefined,
        limit: 25,
      }),
    enabled: open && !selectedItem,
  });

  useEffect(() => {
    if (!open) return;
    setSelectedItem(request?.item ?? null);
    setSearchText('');
    setSelectedChip('');
    setSubmitError(null);
    setIsRetryableNetworkError(false);

    const nextType: MovementType =
      request?.initialType === 'ADJUSTMENT' || Boolean(request?.correctionOfId)
        ? 'ADJUSTMENT'
        : (request?.initialType ?? 'IN');
    const nextQty = nextType === 'ADJUSTMENT' ? -1 : 1;
    const nextReason =
      request?.initialReason ??
      (request?.correctionOfId ? COPY.movements.correctionReasonPrefix(request.correctionOfId) : '');

    reset({
      type: nextType,
      quantity: nextQty,
      reference: '',
      reason: nextReason,
    });

    const freshKey = generateIdempotencyKey();
    setIdempotencyKey(freshKey);
    lastSignatureRef.current = JSON.stringify({
      itemId: request?.item?.id ?? request?.itemId ?? 0,
      type: nextType,
      quantity: nextQty,
      reference: '',
      reason: nextReason,
    });
  }, [open, request, reset]);

  useEffect(() => {
    if (open && !selectedItem && fetchItemQuery.data) {
      setSelectedItem(fetchItemQuery.data);
    }
  }, [open, selectedItem, fetchItemQuery.data]);

  useEffect(() => {
    if (!open || !selectedItem) return;
    const currentSignature = JSON.stringify({
      itemId: selectedItem.id,
      type: watchedType,
      quantity: watchedQuantity,
      reference: watchedReference,
      reason: watchedReason,
    });
    if (lastSignatureRef.current !== '' && currentSignature !== lastSignatureRef.current) {
      lastSignatureRef.current = currentSignature;
      setIdempotencyKey(generateIdempotencyKey());
      setIsRetryableNetworkError(false);
      setSubmitError(null);
    }
  }, [open, selectedItem, watchedType, watchedQuantity, watchedReference, watchedReason]);

  const mutation = useMutation({
    mutationFn: async (input: { item: ItemResponse; payload: CreateMovementRequest; key: string }) => {
      const response = await createItemMovement(input.item.id, input.payload, input.key);
      return { response, item: input.item };
    },
    onSuccess: ({ response, item }) => {
      void queryClient.invalidateQueries({ queryKey: ['item', item.id] });
      void queryClient.invalidateQueries({ queryKey: ['item', item.id, 'movements'] });
      void queryClient.invalidateQueries({ queryKey: ['items'] });
      void queryClient.invalidateQueries({ queryKey: ['movements'] });
      void queryClient.invalidateQueries({ queryKey: ['alerts'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });

      const updatedItem: ItemResponse = {
        ...item,
        quantity: response.data.balanceAfter,
        lowStock: response.data.balanceAfter <= item.reorderLevel,
      };

      if (response.idempotencyReplayed) {
        pushToast(COPY.movements.replayedToast, 'info');
      } else {
        pushToast(
          COPY.movements.recordedToast(
            item.name,
            formatSignedDelta(response.data.delta),
            response.data.balanceAfter,
          ),
          'success',
          [
            {
              label: COPY.movements.toastViewHistory,
              onClick: () => {
                void navigate('/app/movements');
              },
            },
            {
              label: COPY.movements.toastRecordAgain,
              onClick: () => {
                onReopen({ initialType: response.data.type === 'OUT' ? 'OUT' : 'IN' });
              },
            },
            {
              label: COPY.movements.toastCorrect,
              onClick: () => {
                onReopen({
                  item: updatedItem,
                  initialType: 'ADJUSTMENT',
                  correctionOfId: response.data.movementId,
                });
              },
            },
          ],
        );
      }
      onClose();
    },
    onError: (error) => {
      if (error instanceof ApiError) {
        setIsRetryableNetworkError(false);
        if (error.code === 'IDEMPOTENCY_KEY_REUSED') {
          setIdempotencyKey(generateIdempotencyKey());
        }
        if (error.errors.length > 0) {
          let mappedAny = false;
          for (const fieldError of error.errors) {
            if (
              fieldError.field === 'type' ||
              fieldError.field === 'quantity' ||
              fieldError.field === 'reference' ||
              fieldError.field === 'reason'
            ) {
              setError(fieldError.field, { message: fieldError.message });
              mappedAny = true;
            }
          }
          if (mappedAny) return;
        }
        setSubmitError(error);
        return;
      }

      setIsRetryableNetworkError(true);
      setSubmitError(error);
    },
  });

  const onSubmit = (values: MovementFormValues) => {
    if (!selectedItem || mutation.isPending) return;
    setSubmitError(null);
    const payload = buildPayload(values);
    mutation.mutate({ item: selectedItem, payload, key: idempotencyKey });
  };

  const numericQty = watchedQuantity;
  const validIntQty = Number.isFinite(numericQty) && Number.isInteger(numericQty);
  const signedDelta =
    !validIntQty
      ? 0
      : watchedType === 'OUT'
        ? -Math.abs(numericQty)
        : watchedType === 'IN'
          ? Math.abs(numericQty)
          : numericQty;
  const projectedBalance = selectedItem ? selectedItem.quantity + signedDelta : 0;
  const exceedsStock =
    Boolean(selectedItem) &&
    validIntQty &&
    ((watchedType === 'OUT' && numericQty > (selectedItem?.quantity ?? 0)) ||
      (watchedType === 'ADJUSTMENT' && projectedBalance < 0));

  const apiError = submitError instanceof ApiError ? submitError : null;
  const isInsufficientStock = apiError?.code === 'INSUFFICIENT_STOCK';
  const isItemInactive = Boolean(selectedItem && !selectedItem.active) || apiError?.code === 'ITEM_INACTIVE';

  const quickChips =
    watchedType === 'IN'
      ? COPY.movements.quickReasonsIn
      : watchedType === 'OUT'
        ? COPY.movements.quickReasonsOut
        : [];

  const handleSelectChip = (chip: string) => {
    setSelectedChip(chip);
    if (chip === COPY.movements.otherReasonChip) {
      setValue('reason', '', { shouldValidate: true });
      reasonInputRef.current?.focus();
    } else {
      setValue('reason', chip, { shouldValidate: true });
    }
  };

  const adjustStepper = (delta: number) => {
    const current = Number.isFinite(numericQty) ? Math.trunc(numericQty) : 0;
    let next = current + delta;
    if (watchedType !== 'ADJUSTMENT' && next < 1) {
      next = 1;
    } else if (watchedType === 'ADJUSTMENT' && next === 0) {
      next = delta > 0 ? 1 : -1;
    }
    setValue('quantity', next, { shouldValidate: true });
  };

  const reasonRegistration = register('reason');

  return (
    <ModalDialog
      open={open}
      title={isCorrection ? COPY.movements.correctionModalTitle : COPY.movements.modalTitle}
      description={
        selectedItem
          ? COPY.movements.modalDesc(
              selectedItem.sku,
              selectedItem.name,
              selectedItem.quantity,
              selectedItem.unit,
            )
          : COPY.movements.selectItemPlaceholder
      }
      onClose={onClose}
    >
      {!selectedItem ? (
        <div className="space-y-3">
          <p className="text-xs font-semibold tracking-wide text-slate-600 uppercase">
            {COPY.movements.step1Title}
          </p>
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchText}
              onChange={(event) => {
                setSearchText(event.target.value);
              }}
              placeholder={COPY.movements.searchItemPlaceholder}
              aria-label={COPY.movements.searchItemAria}
              className="block min-h-11 w-full rounded-md border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none"
            />
          </div>

          {searchItemsQuery.isLoading || fetchItemQuery.isLoading ? (
            <p className="text-sm text-slate-500">{COPY.common.loading}</p>
          ) : (searchItemsQuery.data?.items ?? []).length === 0 ? (
            <p className="rounded-md border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
              {COPY.items.emptyTitle}
            </p>
          ) : (
            <ul className="max-h-72 divide-y divide-slate-200 overflow-y-auto rounded-md border border-slate-200">
              {(searchItemsQuery.data?.items ?? []).map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedItem(item);
                    }}
                    className="flex min-h-12 w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-sm hover:bg-slate-50"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-900">{item.name}</p>
                      <p className="font-mono text-xs text-slate-500">{item.sku}</p>
                    </div>
                    <span className="shrink-0 text-xs font-medium text-slate-700 tabular-nums">
                      {item.quantity} {item.unit}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} className="space-y-4" noValidate>
          {!request?.item && !request?.itemId ? (
            <div className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
              <span className="font-medium text-slate-800">
                {selectedItem.name} ({selectedItem.sku})
              </span>
              <button
                type="button"
                onClick={() => {
                  setSelectedItem(null);
                  setSubmitError(null);
                }}
                className="font-medium text-teal-700 hover:text-teal-900"
              >
                {COPY.movements.changeItem}
              </button>
            </div>
          ) : null}

          {isCorrection ? (
            <div className="rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
              {COPY.movements.correctionNote}
            </div>
          ) : null}

          {isItemInactive ? (
            <div
              role="alert"
              className="rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <div>
                  <p className="font-medium text-amber-950">{COPY.movements.inactiveTitle}</p>
                  <p className="mt-0.5 text-xs text-amber-800">{COPY.movements.inactiveDesc}</p>
                </div>
              </div>
            </div>
          ) : isInsufficientStock ? (
            <div
              role="alert"
              data-error-code="INSUFFICIENT_STOCK"
              className="rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-900"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-rose-950">
                    {COPY.errors.byCode.INSUFFICIENT_STOCK.title}
                  </p>
                  <p className="mt-1 text-xs text-rose-800">
                    {apiError.available !== undefined
                      ? COPY.movements.exceedsStockError(apiError.available)
                      : COPY.errors.byCode.INSUFFICIENT_STOCK.detail}
                  </p>
                  {apiError.available !== undefined && apiError.requested !== undefined ? (
                    <dl className="mt-2.5 grid grid-cols-2 gap-2 rounded-md border border-rose-200 bg-white px-3 py-2 text-xs">
                      <div>
                        <dt className="text-slate-500">{COPY.movements.availableLabel}</dt>
                        <dd className="mt-0.5 font-semibold text-slate-900 tabular-nums">
                          {apiError.available} {selectedItem.unit}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">{COPY.movements.requestedLabel}</dt>
                        <dd className="mt-0.5 font-semibold text-rose-700 tabular-nums">
                          {apiError.requested} {selectedItem.unit}
                        </dd>
                      </div>
                    </dl>
                  ) : null}
                </div>
              </div>
            </div>
          ) : isRetryableNetworkError ? (
            <div
              role="alert"
              className="rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900"
            >
              <div className="flex items-start gap-2.5">
                <RefreshCw
                  className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <div>
                  <p className="font-medium text-amber-950">{COPY.movements.networkErrorTitle}</p>
                  <p className="mt-0.5 text-xs text-amber-800">{COPY.movements.networkErrorDesc}</p>
                </div>
              </div>
            </div>
          ) : (
            <ProblemBanner error={submitError} />
          )}

          <fieldset disabled={isItemInactive || mutation.isPending} className="space-y-4">
            {!isCorrection ? (
              <div>
                <span className="block text-sm font-medium text-slate-700">
                  {COPY.movements.typeLabel}
                </span>
                <div className="mt-1.5 grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setValue('type', 'IN', { shouldValidate: true });
                      setSelectedChip('');
                    }}
                    aria-pressed={watchedType === 'IN'}
                    className={`flex min-h-14 items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-left transition-colors ${
                      watchedType === 'IN'
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-950'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <ArrowDownLeft
                      className="h-5 w-5 shrink-0 text-emerald-700"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <div>
                      <span className="block text-sm font-semibold">{COPY.movements.typeIn}</span>
                      <span className="block text-[11px] text-slate-500">
                        {COPY.movements.typeInHint}
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setValue('type', 'OUT', { shouldValidate: true });
                      setSelectedChip('');
                    }}
                    aria-pressed={watchedType === 'OUT'}
                    className={`flex min-h-14 items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-left transition-colors ${
                      watchedType === 'OUT'
                        ? 'border-rose-600 bg-rose-50 text-rose-950'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <ArrowUpRight
                      className="h-5 w-5 shrink-0 text-rose-700"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <div>
                      <span className="block text-sm font-semibold">{COPY.movements.typeOut}</span>
                      <span className="block text-[11px] text-slate-500">
                        {COPY.movements.typeOutHint}
                      </span>
                    </div>
                  </button>
                </div>
              </div>
            ) : null}

            <div>
              <label
                htmlFor="movement-quantity"
                className="block text-sm font-medium text-slate-700"
              >
                {COPY.movements.quantityLabel(selectedItem.unit)}
              </label>
              <div className="mt-1.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    adjustStepper(-1);
                  }}
                  aria-label={COPY.movements.decreaseQtyAria}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                >
                  <Minus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
                <input
                  id="movement-quantity"
                  type="number"
                  inputMode="numeric"
                  step={1}
                  {...register('quantity', { valueAsNumber: true })}
                  aria-invalid={Boolean(errors.quantity)}
                  className="block min-h-11 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-center text-base font-medium text-slate-900 tabular-nums focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none disabled:bg-slate-100"
                />
                <button
                  type="button"
                  onClick={() => {
                    adjustStepper(1);
                  }}
                  aria-label={COPY.movements.increaseQtyAria}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                >
                  <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>
              {errors.quantity ? (
                <p className="mt-1 text-xs text-rose-600">{errors.quantity.message}</p>
              ) : isCorrection ? (
                <p className="mt-1 text-xs text-slate-500">{COPY.movements.quantityAdjustmentHint}</p>
              ) : null}
            </div>

            {quickChips.length > 0 ? (
              <div>
                <span className="block text-xs font-medium text-slate-600">
                  {COPY.movements.quickReasonsLabel}
                </span>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {quickChips.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => {
                        handleSelectChip(chip);
                      }}
                      aria-pressed={selectedChip === chip}
                      className={`min-h-9 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                        selectedChip === chip
                          ? 'border-teal-700 bg-teal-50 text-teal-800'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="movement-reason"
                  className="block text-sm font-medium text-slate-700"
                >
                  {COPY.movements.reasonLabel}{' '}
                  <span className="font-normal text-slate-400">({COPY.common.optional})</span>
                </label>
                <input
                  id="movement-reason"
                  type="text"
                  placeholder={COPY.movements.reasonPlaceholder}
                  {...reasonRegistration}
                  ref={(element) => {
                    reasonRegistration.ref(element);
                    reasonInputRef.current = element;
                  }}
                  aria-invalid={Boolean(errors.reason)}
                  className="mt-1 block min-h-11 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none disabled:bg-slate-100"
                />
                {errors.reason ? (
                  <p className="mt-1 text-xs text-rose-600">{errors.reason.message}</p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="movement-reference"
                  className="block text-sm font-medium text-slate-700"
                >
                  {COPY.movements.referenceLabel}{' '}
                  <span className="font-normal text-slate-400">({COPY.common.optional})</span>
                </label>
                <input
                  id="movement-reference"
                  type="text"
                  placeholder={COPY.movements.referencePlaceholder}
                  {...register('reference')}
                  aria-invalid={Boolean(errors.reference)}
                  className="mt-1 block min-h-11 w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none disabled:bg-slate-100"
                />
                {errors.reference ? (
                  <p className="mt-1 text-xs text-rose-600">{errors.reference.message}</p>
                ) : null}
              </div>
            </div>
          </fieldset>

          <div
            className={`rounded-md border px-3.5 py-2.5 text-sm ${
              exceedsStock
                ? 'border-rose-200 bg-rose-50 text-rose-900'
                : 'border-slate-200 bg-slate-50 text-slate-800'
            }`}
          >
            <p className="font-medium tabular-nums">
              {COPY.movements.previewText(selectedItem.quantity, projectedBalance)}
            </p>
            {exceedsStock ? (
              <p className="mt-1 text-xs font-medium text-rose-700">
                {COPY.movements.exceedsStockError(selectedItem.quantity)}
              </p>
            ) : null}
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={mutation.isPending}
              className="min-h-11 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-60"
            >
              {COPY.common.cancel}
            </button>
            <button
              type="submit"
              disabled={isItemInactive || exceedsStock || mutation.isPending}
              className="min-h-11 rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {mutation.isPending
                ? COPY.movements.submitting
                : isRetryableNetworkError
                  ? COPY.movements.retry
                  : COPY.movements.submit}
            </button>
          </div>
        </form>
      )}
    </ModalDialog>
  );
}
