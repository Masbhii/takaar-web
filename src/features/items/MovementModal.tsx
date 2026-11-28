import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { ApiError } from '../../api/client';
import { createItemMovement } from '../../api/endpoints/movements';
import type { CreateMovementRequest, ItemResponse, MovementType } from '../../api/types';
import { ModalDialog } from '../../components/ModalDialog';
import { ProblemBanner } from '../../components/ProblemBanner';
import { useToast } from '../../components/toastStore';
import { formatSignedDelta } from '../../utils/format';

const movementSchema = z
  .object({
    type: z.enum(['IN', 'OUT', 'ADJUSTMENT']),
    quantity: z.coerce
      .number()
      .refine((val) => Number.isFinite(val) && Number.isInteger(val), 'Quantity must be an integer.'),
    reference: z.string().trim().max(100, 'Reference must be at most 100 characters.'),
    reason: z.string().trim().max(500, 'Reason must be at most 500 characters.'),
  })
  .superRefine((data, ctx) => {
    if (data.type === 'ADJUSTMENT') {
      if (data.quantity === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['quantity'],
          message: 'Adjustment quantity must be a non-zero integer (positive or negative).',
        });
      }
    } else if (data.quantity <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['quantity'],
        message: 'Quantity must be greater than 0.',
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

interface MovementModalProps {
  open: boolean;
  item: ItemResponse;
  onClose: () => void;
}

const MOVEMENT_TYPE_OPTIONS: Array<{ value: MovementType; label: string; hint: string }> = [
  { value: 'IN', label: 'Stock IN', hint: 'Add received units (+)' },
  { value: 'OUT', label: 'Stock OUT', hint: 'Deduct dispatched units (-)' },
  { value: 'ADJUSTMENT', label: 'Adjustment', hint: 'Signed correction (+/-)' },
];

export function MovementModal({ open, item, onClose }: MovementModalProps) {
  const queryClient = useQueryClient();
  const { pushToast } = useToast();

  const [submitError, setSubmitError] = useState<unknown>(null);
  const [isRetryableNetworkError, setIsRetryableNetworkError] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => generateIdempotencyKey());
  const lastSignatureRef = useRef<string>('');

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setError,
    formState: { errors },
  } = useForm<MovementFormValues>({
    resolver: zodResolver(movementSchema),
    defaultValues: {
      type: 'IN',
      quantity: 1,
      reference: '',
      reason: '',
    },
  });

  const watchedType = watch('type');
  const watchedQuantity = watch('quantity');
  const watchedReference = watch('reference');
  const watchedReason = watch('reason');

  useEffect(() => {
    if (!open) return;
    setSubmitError(null);
    setIsRetryableNetworkError(false);
    reset({
      type: 'IN',
      quantity: 1,
      reference: '',
      reason: '',
    });
    const freshKey = generateIdempotencyKey();
    setIdempotencyKey(freshKey);
    lastSignatureRef.current = JSON.stringify({
      type: 'IN',
      quantity: 1,
      reference: '',
      reason: '',
    });
  }, [open, item.id, reset]);

  useEffect(() => {
    if (!open) return;
    const currentSignature = JSON.stringify({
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
  }, [open, watchedType, watchedQuantity, watchedReference, watchedReason]);

  const mutation = useMutation({
    mutationFn: async (input: { payload: CreateMovementRequest; key: string }) => {
      return createItemMovement(item.id, input.payload, input.key);
    },
    onSuccess: (response) => {
      void queryClient.invalidateQueries({ queryKey: ['item', item.id] });
      void queryClient.invalidateQueries({ queryKey: ['item', item.id, 'movements'] });
      void queryClient.invalidateQueries({ queryKey: ['items'] });
      void queryClient.invalidateQueries({ queryKey: ['movements'] });
      void queryClient.invalidateQueries({ queryKey: ['alerts'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });

      if (response.idempotencyReplayed) {
        pushToast('Request was already processed (replayed safely).', 'info');
      } else {
        pushToast(
          `Recorded ${response.data.type} (${formatSignedDelta(response.data.delta)}). New balance: ${response.data.balanceAfter}.`,
          'success',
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

      // Network / timeout error: preserve the same Idempotency-Key so Retry is safe
      setIsRetryableNetworkError(true);
      setSubmitError(error);
    },
  });

  const onSubmit = (values: MovementFormValues) => {
    setSubmitError(null);
    const payload = buildPayload(values);
    mutation.mutate({ payload, key: idempotencyKey });
  };

  const apiError = submitError instanceof ApiError ? submitError : null;
  const isInsufficientStock = apiError?.code === 'INSUFFICIENT_STOCK';
  const isItemInactive = !item.active || apiError?.code === 'ITEM_INACTIVE';

  return (
    <ModalDialog
      open={open}
      title="Record Stock Movement"
      description={`${item.sku} — ${item.name} (Current stock: ${item.quantity} ${item.unit})`}
      onClose={onClose}
    >
      <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} className="space-y-4" noValidate>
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
                <p className="font-medium text-amber-950">Item is inactive</p>
                <p className="mt-0.5 text-xs text-amber-800">
                  Stock movements cannot be recorded for an inactive item. Reactivate the item
                  first.
                </p>
              </div>
            </div>
          </div>
        ) : isInsufficientStock ? (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-900"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="font-medium text-rose-950">{apiError.title}</p>
                  <span className="rounded border border-rose-200 bg-white px-1.5 py-0.5 font-mono text-[11px] text-rose-700">
                    INSUFFICIENT_STOCK
                  </span>
                </div>
                <p className="mt-1 text-xs text-rose-800">{apiError.detail}</p>
                {apiError.available !== undefined && apiError.requested !== undefined ? (
                  <dl className="mt-2.5 grid grid-cols-2 gap-2 rounded-md border border-rose-200 bg-white px-3 py-2 text-xs">
                    <div>
                      <dt className="text-slate-500">Available</dt>
                      <dd className="mt-0.5 font-semibold text-slate-900 tabular-nums">
                        {apiError.available} {item.unit}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Requested</dt>
                      <dd className="mt-0.5 font-semibold text-rose-700 tabular-nums">
                        {apiError.requested} {item.unit}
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
                <p className="font-medium text-amber-950">Network error — safe to retry</p>
                <p className="mt-0.5 text-xs text-amber-800">
                  The server response was not received. Clicking Retry will reuse the same
                  Idempotency-Key so stock is not adjusted twice.
                </p>
              </div>
            </div>
          </div>
        ) : (
          <ProblemBanner error={submitError} />
        )}

        <fieldset disabled={isItemInactive || mutation.isPending} className="space-y-4">
          <div>
            <span className="block text-sm font-medium text-slate-700">Movement Type</span>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {MOVEMENT_TYPE_OPTIONS.map((option) => (
                <label
                  key={option.value}
                  className={`cursor-pointer rounded-md border px-3 py-2 text-left transition-colors ${
                    watchedType === option.value
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="radio"
                    value={option.value}
                    {...register('type')}
                    className="sr-only"
                  />
                  <span className="block text-xs font-semibold">{option.label}</span>
                  <span className="mt-0.5 block text-[11px] text-slate-500">{option.hint}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="movement-quantity" className="block text-sm font-medium text-slate-700">
              Quantity ({item.unit})
            </label>
            <input
              id="movement-quantity"
              type="number"
              step={1}
              {...register('quantity')}
              aria-invalid={Boolean(errors.quantity)}
              className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/20 focus:outline-none disabled:bg-slate-100"
            />
            {errors.quantity ? (
              <p className="mt-1 text-xs text-rose-600">{errors.quantity.message}</p>
            ) : watchedType === 'ADJUSTMENT' ? (
              <p className="mt-1 text-xs text-slate-500">
                Enter a positive integer to add stock or a negative integer to subtract stock.
              </p>
            ) : (
              <p className="mt-1 text-xs text-slate-500">Enter a positive whole number.</p>
            )}
          </div>

          <div>
            <label
              htmlFor="movement-reference"
              className="block text-sm font-medium text-slate-700"
            >
              Reference <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="movement-reference"
              type="text"
              placeholder="PO-1042 or SO-889"
              {...register('reference')}
              aria-invalid={Boolean(errors.reference)}
              className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/20 focus:outline-none disabled:bg-slate-100"
            />
            {errors.reference ? (
              <p className="mt-1 text-xs text-rose-600">{errors.reference.message}</p>
            ) : null}
          </div>

          <div>
            <label htmlFor="movement-reason" className="block text-sm font-medium text-slate-700">
              Reason <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <textarea
              id="movement-reason"
              rows={2}
              placeholder="Supplier delivery, order dispatch, or damaged goods write-off"
              {...register('reason')}
              aria-invalid={Boolean(errors.reason)}
              className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/20 focus:outline-none disabled:bg-slate-100"
            />
            {errors.reason ? (
              <p className="mt-1 text-xs text-rose-600">{errors.reason.message}</p>
            ) : null}
          </div>
        </fieldset>

        <div className="flex items-center justify-between border-t border-slate-200 pt-4">
          <span
            className="max-w-48 truncate font-mono text-[11px] text-slate-400"
            title={`Idempotency-Key: ${idempotencyKey}`}
          >
            Key: {idempotencyKey.slice(0, 8)}...
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={mutation.isPending}
              className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isItemInactive || mutation.isPending}
              className="rounded-md bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {mutation.isPending
                ? 'Submitting...'
                : isRetryableNetworkError
                  ? 'Retry'
                  : 'Record movement'}
            </button>
          </div>
        </div>
      </form>
    </ModalDialog>
  );
}
