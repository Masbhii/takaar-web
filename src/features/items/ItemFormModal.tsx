import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { ApiError } from '../../api/client';
import { createItem, updateItem } from '../../api/endpoints/items';
import type { ItemResponse } from '../../api/types';
import { ModalDialog } from '../../components/ModalDialog';
import { ProblemBanner } from '../../components/ProblemBanner';

const SKU_PATTERN = /^[A-Z0-9][A-Z0-9._-]{1,31}$/;

const createItemSchema = z.object({
  sku: z
    .string()
    .trim()
    .regex(
      SKU_PATTERN,
      'SKU must be 2–32 chars, start with A-Z or 0-9, and contain only A-Z, 0-9, ., _, or -.',
    ),
  name: z
    .string()
    .trim()
    .min(1, 'Name is required.')
    .max(200, 'Name must be at most 200 characters.'),
  unit: z
    .string()
    .trim()
    .min(1, 'Unit is required.')
    .max(16, 'Unit must be at most 16 characters.'),
  reorderLevel: z.coerce
    .number()
    .int('Reorder level must be a whole number.')
    .min(0, 'Reorder level must be 0 or greater.'),
});

const editItemSchema = z.object({
  sku: z.string(),
  name: z
    .string()
    .trim()
    .min(1, 'Name is required.')
    .max(200, 'Name must be at most 200 characters.'),
  unit: z
    .string()
    .trim()
    .min(1, 'Unit is required.')
    .max(16, 'Unit must be at most 16 characters.'),
  reorderLevel: z.coerce
    .number()
    .int('Reorder level must be a whole number.')
    .min(0, 'Reorder level must be 0 or greater.'),
});

type ItemFormValues = z.infer<typeof createItemSchema>;

interface ItemFormModalProps {
  open: boolean;
  item?: ItemResponse;
  onClose: () => void;
  onSuccess?: (saved: ItemResponse) => void;
}

export function ItemFormModal({ open, item, onClose, onSuccess }: ItemFormModalProps) {
  const isEdit = Boolean(item);
  const queryClient = useQueryClient();
  const [submitError, setSubmitError] = useState<unknown>(null);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<ItemFormValues>({
    resolver: zodResolver(isEdit ? editItemSchema : createItemSchema),
    defaultValues: {
      sku: item?.sku ?? '',
      name: item?.name ?? '',
      unit: item?.unit ?? 'pcs',
      reorderLevel: item?.reorderLevel ?? 0,
    },
  });

  useEffect(() => {
    if (!open) return;
    setSubmitError(null);
    reset({
      sku: item?.sku ?? '',
      name: item?.name ?? '',
      unit: item?.unit ?? 'pcs',
      reorderLevel: item?.reorderLevel ?? 0,
    });
  }, [open, item, reset]);

  const mutation = useMutation({
    mutationFn: async (values: ItemFormValues) => {
      if (item) {
        return updateItem(item.id, {
          name: values.name,
          unit: values.unit,
          reorderLevel: values.reorderLevel,
        });
      }
      return createItem({
        sku: values.sku,
        name: values.name,
        unit: values.unit,
        reorderLevel: values.reorderLevel,
      });
    },
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: ['items'] });
      void queryClient.invalidateQueries({ queryKey: ['item', saved.id] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      onSuccess?.(saved);
      onClose();
    },
    onError: (error) => {
      if (error instanceof ApiError) {
        if (error.code === 'SKU_ALREADY_EXISTS') {
          setError('sku', { message: error.detail || 'SKU already exists.' });
          return;
        }
        if (error.errors.length > 0) {
          let mappedAny = false;
          for (const fieldError of error.errors) {
            if (
              fieldError.field === 'sku' ||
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

  const onSubmit = (values: ItemFormValues) => {
    setSubmitError(null);
    mutation.mutate(values);
  };

  return (
    <ModalDialog
      open={open}
      title={isEdit ? 'Edit Item' : 'New Item'}
      description={
        isEdit
          ? 'Update item metadata. Stock quantity can only be changed through stock movements or opname.'
          : 'Create a new catalog item. Initial stock quantity starts at 0.'
      }
      onClose={onClose}
    >
      <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} className="space-y-4" noValidate>
        <ProblemBanner error={submitError} />

        <div>
          <label htmlFor="item-sku" className="block text-sm font-medium text-slate-700">
            SKU
          </label>
          <input
            id="item-sku"
            type="text"
            disabled={isEdit}
            placeholder="SKU-001"
            {...register('sku')}
            aria-invalid={Boolean(errors.sku)}
            className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/20 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
          />
          {errors.sku ? (
            <p className="mt-1 text-xs text-rose-600">{errors.sku.message}</p>
          ) : !isEdit ? (
            <p className="mt-1 text-xs text-slate-500">
              Uppercase letters, digits, dots, underscores, or hyphens (2–32 chars).
            </p>
          ) : null}
        </div>

        <div>
          <label htmlFor="item-name" className="block text-sm font-medium text-slate-700">
            Name
          </label>
          <input
            id="item-name"
            type="text"
            placeholder="Corrugated Box 40x30x20"
            {...register('name')}
            aria-invalid={Boolean(errors.name)}
            className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/20 focus:outline-none"
          />
          {errors.name ? <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p> : null}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="item-unit" className="block text-sm font-medium text-slate-700">
              Unit
            </label>
            <input
              id="item-unit"
              type="text"
              placeholder="pcs"
              {...register('unit')}
              aria-invalid={Boolean(errors.unit)}
              className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/20 focus:outline-none"
            />
            {errors.unit ? (
              <p className="mt-1 text-xs text-rose-600">{errors.unit.message}</p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="item-reorder-level"
              className="block text-sm font-medium text-slate-700"
            >
              Reorder Level
            </label>
            <input
              id="item-reorder-level"
              type="number"
              min={0}
              step={1}
              {...register('reorderLevel')}
              aria-invalid={Boolean(errors.reorderLevel)}
              className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/20 focus:outline-none"
            />
            {errors.reorderLevel ? (
              <p className="mt-1 text-xs text-rose-600">{errors.reorderLevel.message}</p>
            ) : null}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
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
            disabled={mutation.isPending}
            className="rounded-md bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {mutation.isPending ? 'Saving...' : isEdit ? 'Save changes' : 'Create item'}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
