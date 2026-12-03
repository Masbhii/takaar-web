import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { ApiError } from '../../api/client';
import { createItem, updateItem } from '../../api/endpoints/items';
import { createUnit, listSkuPrefixes, listUnits } from '../../api/endpoints/masterData';
import { createItemMovement } from '../../api/endpoints/movements';
import type { CreateItemRequest, ItemResponse } from '../../api/types';
import { useAuth } from '../../auth/authContextStore';
import { ModalDialog } from '../../components/ModalDialog';
import { ProblemBanner } from '../../components/ProblemBanner';
import { COPY } from '../../copy/id';

const SKU_PATTERN = /^[A-Z0-9][A-Z0-9._-]{1,31}$/;

const itemFormSchema = z
  .object({
    skuMode: z.enum(['manual', 'prefix']),
    sku: z.string(),
    prefixId: z.coerce.number().int().min(0),
    name: z.string().trim().min(1, COPY.items.nameRequired).max(200, COPY.items.nameMax),
    unit: z.string().trim().min(1, COPY.items.unitRequired).max(16, COPY.items.unitMax),
    reorderLevel: z.coerce.number().int(COPY.items.reorderInt).min(0, COPY.items.reorderMin),
    initialStock: z.coerce
      .number()
      .int(COPY.items.initialStockInt)
      .min(0, COPY.items.initialStockMin),
  })
  .superRefine((data, ctx) => {
    if (data.skuMode === 'manual') {
      if (!SKU_PATTERN.test(data.sku.trim())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['sku'],
          message: COPY.items.skuValidation,
        });
      }
    } else if (data.prefixId <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['prefixId'],
        message: 'Select an active SKU prefix.',
      });
    }
  });

const editItemSchema = z.object({
  skuMode: z.enum(['manual', 'prefix']),
  sku: z.string(),
  prefixId: z.coerce.number().int().min(0),
  name: z.string().trim().min(1, COPY.items.nameRequired).max(200, COPY.items.nameMax),
  unit: z.string().trim().min(1, COPY.items.unitRequired).max(16, COPY.items.unitMax),
  reorderLevel: z.coerce.number().int(COPY.items.reorderInt).min(0, COPY.items.reorderMin),
  initialStock: z.coerce.number().int().min(0),
});

type ItemFormValues = z.infer<typeof itemFormSchema>;

interface PartialStockFailure {
  createdItem: ItemResponse;
  initialStock: number;
  idempotencyKey: string;
  error: unknown;
}

function generateKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `init-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

interface ItemFormModalProps {
  open: boolean;
  item?: ItemResponse;
  onClose: () => void;
  onSuccess?: (saved: ItemResponse) => void;
}

export function ItemFormModal({ open, item, onClose, onSuccess }: ItemFormModalProps) {
  const isEdit = Boolean(item);
  const { hasRole } = useAuth();
  const isAdmin = hasRole('ADMIN');
  const queryClient = useQueryClient();

  const [submitError, setSubmitError] = useState<unknown>(null);
  const [partialFailure, setPartialFailure] = useState<PartialStockFailure | null>(null);
  const [inlineUnitOpen, setInlineUnitOpen] = useState(false);
  const [newUnitCode, setNewUnitCode] = useState('');
  const [newUnitName, setNewUnitName] = useState('');
  const [inlineUnitError, setInlineUnitError] = useState<string | null>(null);

  const activePrefixesQuery = useQuery({
    queryKey: ['master-data', 'sku-prefixes', { active: true }],
    queryFn: () => listSkuPrefixes({ active: true }),
    enabled: open && !isEdit,
  });

  const activeUnitsQuery = useQuery({
    queryKey: ['master-data', 'units', { active: true }],
    queryFn: () => listUnits({ active: true }),
    enabled: open,
  });

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    setError,
    formState: { errors },
  } = useForm<ItemFormValues>({
    resolver: zodResolver(isEdit ? editItemSchema : itemFormSchema),
    defaultValues: {
      skuMode: 'manual',
      sku: item?.sku ?? '',
      prefixId: 0,
      name: item?.name ?? '',
      unit: item?.unit ?? 'pcs',
      reorderLevel: item?.reorderLevel ?? 0,
      initialStock: 0,
    },
  });

  const watchedSkuMode = watch('skuMode');
  const watchedPrefixId = watch('prefixId');
  const watchedUnit = watch('unit');

  useEffect(() => {
    if (!open) return;
    setSubmitError(null);
    setPartialFailure(null);
    setInlineUnitOpen(false);
    setNewUnitCode('');
    setNewUnitName('');
    setInlineUnitError(null);
    reset({
      skuMode: 'manual',
      sku: item?.sku ?? '',
      prefixId: 0,
      name: item?.name ?? '',
      unit: item?.unit ?? 'pcs',
      reorderLevel: item?.reorderLevel ?? 0,
      initialStock: 0,
    });
  }, [open, item, reset]);

  const activePrefixes = activePrefixesQuery.data ?? [];
  const selectedPrefix = activePrefixes.find((p) => p.id === watchedPrefixId) ?? null;

  const unitPills: Array<{ code: string; label: string }> =
    activeUnitsQuery.data && activeUnitsQuery.data.length > 0
      ? activeUnitsQuery.data.map((u) => ({ code: u.code, label: u.code }))
      : COPY.items.unitPresets.map((code) => ({ code, label: code }));

  const invalidateAfterSave = (savedId: number) => {
    void queryClient.invalidateQueries({ queryKey: ['items'] });
    void queryClient.invalidateQueries({ queryKey: ['item', savedId] });
    void queryClient.invalidateQueries({ queryKey: ['movements'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    void queryClient.invalidateQueries({ queryKey: ['master-data', 'sku-prefixes'] });
  };

  const inlineUnitMutation = useMutation({
    mutationFn: (payload: { code: string; name: string }) => createUnit(payload),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['master-data', 'units'] });
      setValue('unit', created.code, { shouldValidate: true });
      setNewUnitCode('');
      setNewUnitName('');
      setInlineUnitError(null);
      setInlineUnitOpen(false);
    },
    onError: (error) => {
      setInlineUnitError(error instanceof Error ? error.message : 'Unable to add unit.');
    },
  });

  const retryInitialStockMutation = useMutation({
    mutationFn: async (failure: PartialStockFailure) => {
      await createItemMovement(
        failure.createdItem.id,
        {
          type: 'IN',
          quantity: failure.initialStock,
          reason: COPY.items.initialStockReason,
        },
        failure.idempotencyKey,
      );
      return failure.createdItem;
    },
    onSuccess: (createdItem) => {
      invalidateAfterSave(createdItem.id);
      setPartialFailure(null);
      onSuccess?.(createdItem);
      onClose();
    },
    onError: (error) => {
      setPartialFailure((current) => (current ? { ...current, error } : null));
    },
  });

  const mutation = useMutation({
    mutationFn: async (values: ItemFormValues) => {
      if (item) {
        return updateItem(item.id, {
          name: values.name,
          unit: values.unit,
          reorderLevel: values.reorderLevel,
        });
      }

      const payload: CreateItemRequest =
        values.skuMode === 'prefix'
          ? {
              prefixId: values.prefixId,
              name: values.name,
              unit: values.unit,
              reorderLevel: values.reorderLevel,
            }
          : {
              sku: values.sku.trim(),
              name: values.name,
              unit: values.unit,
              reorderLevel: values.reorderLevel,
            };

      const created = await createItem(payload);

      if (values.initialStock > 0) {
        const key = generateKey();
        try {
          await createItemMovement(
            created.id,
            {
              type: 'IN',
              quantity: values.initialStock,
              reason: COPY.items.initialStockReason,
            },
            key,
          );
        } catch (error) {
          invalidateAfterSave(created.id);
          setPartialFailure({
            createdItem: created,
            initialStock: values.initialStock,
            idempotencyKey: key,
            error,
          });
          return null;
        }
      }

      return created;
    },
    onSuccess: (saved) => {
      if (!saved) return;
      invalidateAfterSave(saved.id);
      onSuccess?.(saved);
      onClose();
    },
    onError: (error) => {
      if (error instanceof ApiError) {
        if (error.code === 'SKU_ALREADY_EXISTS') {
          setError('sku', {
            message: COPY.errors.byCode.SKU_ALREADY_EXISTS.detail,
          });
          return;
        }
        if (error.errors.length > 0) {
          let mappedAny = false;
          for (const fieldError of error.errors) {
            if (
              fieldError.field === 'sku' ||
              fieldError.field === 'prefixId' ||
              fieldError.field === 'name' ||
              fieldError.field === 'unit' ||
              fieldError.field === 'reorderLevel'
            ) {
              setError(fieldError.field, { message: fieldError.message });
              mappedAny = true;
            }
          }
          if (mappedAny) return;
        }
      }
      setSubmitError(error);
    },
  });

  const handleAddInlineUnit = () => {
    const code = newUnitCode.trim();
    const name = newUnitName.trim();
    if (!code || !name) {
      setInlineUnitError('Both unit code and name are required.');
      return;
    }
    setInlineUnitError(null);
    inlineUnitMutation.mutate({ code, name });
  };

  const onSubmit = (values: ItemFormValues) => {
    setSubmitError(null);
    mutation.mutate(values);
  };

  return (
    <ModalDialog
      open={open}
      title={isEdit ? COPY.items.editItem : COPY.items.newItem}
      description={isEdit ? COPY.items.formEditDesc : COPY.items.formCreateDesc}
      onClose={onClose}
    >
      {partialFailure ? (
        <div className="space-y-4">
          <div
            role="alert"
            className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <div>
                <p className="font-semibold text-amber-950">{COPY.items.partialFailureTitle}</p>
                <p className="mt-1 text-xs text-amber-800">
                  {COPY.items.partialFailureDesc(
                    partialFailure.createdItem.sku,
                    partialFailure.initialStock,
                    partialFailure.createdItem.unit,
                  )}
                </p>
              </div>
            </div>
          </div>

          <ProblemBanner error={partialFailure.error} />

          <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={retryInitialStockMutation.isPending}
              className="min-h-10 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              {COPY.items.skipInitialStock}
            </button>
            <button
              type="button"
              disabled={retryInitialStockMutation.isPending}
              onClick={() => {
                retryInitialStockMutation.mutate(partialFailure);
              }}
              className="min-h-10 rounded-md bg-teal-700 px-3.5 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
            >
              {retryInitialStockMutation.isPending
                ? COPY.common.saving
                : COPY.items.retryInitialStock}
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} className="space-y-4" noValidate>
          <ProblemBanner error={submitError} />

          {!isEdit ? (
            <div className="space-y-3">
              <div
                role="group"
                aria-label="SKU generation mode"
                className="grid grid-cols-2 gap-1 rounded-md border border-slate-200 bg-slate-50 p-1"
              >
                <button
                  type="button"
                  onClick={() => {
                    setValue('skuMode', 'prefix', { shouldValidate: false });
                    const firstPrefix = activePrefixes.at(0);
                    if (watchedPrefixId === 0 && firstPrefix) {
                      setValue('prefixId', firstPrefix.id, { shouldValidate: true });
                    }
                  }}
                  aria-pressed={watchedSkuMode === 'prefix'}
                  className={`min-h-9 rounded px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    watchedSkuMode === 'prefix'
                      ? 'bg-white text-teal-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Auto-generate from Prefix
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setValue('skuMode', 'manual', { shouldValidate: false });
                  }}
                  aria-pressed={watchedSkuMode === 'manual'}
                  className={`min-h-9 rounded px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    watchedSkuMode === 'manual'
                      ? 'bg-white text-teal-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Manual SKU
                </button>
              </div>

              {watchedSkuMode === 'prefix' ? (
                <div>
                  <label
                    htmlFor="item-prefix"
                    className="block text-sm font-medium text-slate-700"
                  >
                    SKU Prefix
                  </label>
                  <select
                    id="item-prefix"
                    {...register('prefixId', { valueAsNumber: true })}
                    aria-invalid={Boolean(errors.prefixId)}
                    className="mt-1 block min-h-11 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none"
                  >
                    <option value={0}>Select an active prefix...</option>
                    {activePrefixes.map((prefix) => (
                      <option key={prefix.id} value={prefix.id}>
                        {prefix.code} — {prefix.name} ({prefix.nextPreview})
                      </option>
                    ))}
                  </select>
                  {selectedPrefix ? (
                    <p className="mt-1 text-xs text-slate-600">
                      Next SKU:{' '}
                      <span className="font-mono font-semibold text-teal-800">
                        {selectedPrefix.nextPreview}
                      </span>
                    </p>
                  ) : null}
                  {errors.prefixId ? (
                    <p className="mt-1 text-xs text-rose-600">{errors.prefixId.message}</p>
                  ) : null}
                </div>
              ) : (
                <div>
                  <label htmlFor="item-sku" className="block text-sm font-medium text-slate-700">
                    {COPY.items.skuLabel}
                  </label>
                  <input
                    id="item-sku"
                    type="text"
                    placeholder="SKU-001"
                    {...register('sku')}
                    aria-invalid={Boolean(errors.sku)}
                    className="mt-1 block min-h-11 w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none"
                  />
                  {errors.sku ? (
                    <p className="mt-1 text-xs text-rose-600">{errors.sku.message}</p>
                  ) : (
                    <p className="mt-1 text-xs text-slate-500">{COPY.items.skuHint}</p>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div>
              <label htmlFor="item-sku" className="block text-sm font-medium text-slate-700">
                {COPY.items.skuLabel}
              </label>
              <input
                id="item-sku"
                type="text"
                disabled
                {...register('sku')}
                className="mt-1 block min-h-11 w-full rounded-md border border-slate-300 bg-slate-100 px-3 py-2 font-mono text-sm text-slate-500"
              />
            </div>
          )}

          <div>
            <label htmlFor="item-name" className="block text-sm font-medium text-slate-700">
              {COPY.items.nameLabel}
            </label>
            <input
              id="item-name"
              type="text"
              placeholder="Kardus Polos 40x30x20"
              {...register('name')}
              aria-invalid={Boolean(errors.name)}
              className="mt-1 block min-h-11 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none"
            />
            {errors.name ? <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p> : null}
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="item-unit" className="block text-sm font-medium text-slate-700">
                {COPY.items.unitLabel}
              </label>
              {isAdmin ? (
                <button
                  type="button"
                  onClick={() => {
                    setInlineUnitError(null);
                    setInlineUnitOpen((prev) => !prev);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-900"
                >
                  <Plus className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>+ Add unit</span>
                </button>
              ) : null}
            </div>

            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {unitPills.map((preset) => (
                <button
                  key={preset.code}
                  type="button"
                  onClick={() => {
                    setValue('unit', preset.code, { shouldValidate: true });
                  }}
                  aria-pressed={watchedUnit === preset.code}
                  className={`min-h-8 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors ${
                    watchedUnit === preset.code
                      ? 'border-teal-700 bg-teal-50 text-teal-800'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            {inlineUnitOpen && isAdmin ? (
              <div className="mt-2 space-y-2 rounded-md border border-slate-200 bg-slate-50 p-3">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    value={newUnitCode}
                    onChange={(event) => {
                      setNewUnitCode(event.target.value);
                    }}
                    placeholder="Unit code (e.g. kg)"
                    aria-label="New unit code"
                    className="min-h-9 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={newUnitName}
                    onChange={(event) => {
                      setNewUnitName(event.target.value);
                    }}
                    placeholder="Unit name (e.g. Kilogram)"
                    aria-label="New unit name"
                    className="min-h-9 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                </div>
                {inlineUnitError ? (
                  <p className="text-xs text-rose-600">{inlineUnitError}</p>
                ) : null}
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setInlineUnitOpen(false);
                      setInlineUnitError(null);
                    }}
                    className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={inlineUnitMutation.isPending}
                    onClick={handleAddInlineUnit}
                    className="rounded bg-teal-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60"
                  >
                    {inlineUnitMutation.isPending ? 'Adding...' : 'Save unit'}
                  </button>
                </div>
              </div>
            ) : null}

            <input
              id="item-unit"
              type="text"
              placeholder="pcs"
              {...register('unit')}
              aria-invalid={Boolean(errors.unit)}
              className="mt-2 block min-h-11 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none"
            />
            {errors.unit ? (
              <p className="mt-1 text-xs text-rose-600">{errors.unit.message}</p>
            ) : null}
          </div>

          <div className={`grid grid-cols-1 gap-4 ${isEdit ? '' : 'sm:grid-cols-2'}`}>
            <div>
              <label
                htmlFor="item-reorder-level"
                className="block text-sm font-medium text-slate-700"
              >
                {COPY.items.reorderLabel}
              </label>
              <input
                id="item-reorder-level"
                type="number"
                inputMode="numeric"
                min={0}
                step={1}
                {...register('reorderLevel')}
                aria-invalid={Boolean(errors.reorderLevel)}
                className="mt-1 block min-h-11 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none"
              />
              {errors.reorderLevel ? (
                <p className="mt-1 text-xs text-rose-600">{errors.reorderLevel.message}</p>
              ) : (
                <p className="mt-1 text-xs text-slate-500">{COPY.items.reorderHint}</p>
              )}
            </div>

            {!isEdit ? (
              <div>
                <label
                  htmlFor="item-initial-stock"
                  className="block text-sm font-medium text-slate-700"
                >
                  {COPY.items.initialStockLabel}{' '}
                  <span className="font-normal text-slate-400">({COPY.common.optional})</span>
                </label>
                <input
                  id="item-initial-stock"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={1}
                  {...register('initialStock')}
                  aria-invalid={Boolean(errors.initialStock)}
                  className="mt-1 block min-h-11 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none"
                />
                {errors.initialStock ? (
                  <p className="mt-1 text-xs text-rose-600">{errors.initialStock.message}</p>
                ) : (
                  <p className="mt-1 text-xs text-slate-500">{COPY.items.initialStockHint}</p>
                )}
              </div>
            ) : null}
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={mutation.isPending}
              className="min-h-10 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-60"
            >
              {COPY.common.cancel}
            </button>
            <button
              type="submit"
              disabled={mutation.isPending}
              className="min-h-10 rounded-md bg-teal-700 px-3.5 py-2 text-sm font-medium text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {mutation.isPending
                ? COPY.common.saving
                : isEdit
                  ? COPY.items.editSubmit
                  : COPY.items.createSubmit}
            </button>
          </div>
        </form>
      )}
    </ModalDialog>
  );
}
