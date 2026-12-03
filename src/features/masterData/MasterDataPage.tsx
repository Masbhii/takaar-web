import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Power, RotateCcw, Ruler, Tag } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import {
  createSkuPrefix,
  createUnit,
  deactivateSkuPrefix,
  deactivateUnit,
  listSkuPrefixes,
  listUnits,
  reactivateSkuPrefix,
  reactivateUnit,
  updateSkuPrefix,
  updateUnit,
} from '../../api/endpoints/masterData';
import type { SkuPrefixResponse, UnitResponse } from '../../api/types';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { EmptyState } from '../../components/EmptyState';
import { TableSkeleton } from '../../components/LoadingSkeleton';
import { ModalDialog } from '../../components/ModalDialog';
import { ProblemBanner } from '../../components/ProblemBanner';
import { StatusBadge } from '../../components/StatusBadge';
import { useToast } from '../../components/toastStore';

const createPrefixSchema = z.object({
  code: z
    .string()
    .trim()
    .transform((val) => val.toUpperCase())
    .refine(
      (val) => /^[A-Z]{2,10}$/.test(val),
      'Code must be 2–10 uppercase letters only (e.g. MKR).',
    ),
  name: z
    .string()
    .trim()
    .min(1, 'Name is required.')
    .max(100, 'Name must be at most 100 characters.'),
});

type CreatePrefixValues = z.infer<typeof createPrefixSchema>;

const createUnitSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, 'Code is required.')
    .max(16, 'Code must be at most 16 characters.'),
  name: z
    .string()
    .trim()
    .min(1, 'Name is required.')
    .max(100, 'Name must be at most 100 characters.'),
});

type CreateUnitValues = z.infer<typeof createUnitSchema>;

const editNameSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Name is required.')
    .max(100, 'Name must be at most 100 characters.'),
});

type EditNameValues = z.infer<typeof editNameSchema>;

type EditTarget =
  | { kind: 'prefix'; record: SkuPrefixResponse }
  | { kind: 'unit'; record: UnitResponse };

type ToggleTarget =
  | { kind: 'prefix'; record: SkuPrefixResponse }
  | { kind: 'unit'; record: UnitResponse };

export function MasterDataPage() {
  const queryClient = useQueryClient();
  const { pushToast } = useToast();

  const [editTarget, setEditTarget] = useState<EditTarget | null>(null);
  const [toggleTarget, setToggleTarget] = useState<ToggleTarget | null>(null);

  const prefixesQuery = useQuery({
    queryKey: ['master-data', 'sku-prefixes'],
    queryFn: () => listSkuPrefixes(),
  });

  const unitsQuery = useQuery({
    queryKey: ['master-data', 'units'],
    queryFn: () => listUnits(),
  });

  const prefixForm = useForm<CreatePrefixValues>({
    resolver: zodResolver(createPrefixSchema),
    defaultValues: { code: '', name: '' },
  });

  const unitForm = useForm<CreateUnitValues>({
    resolver: zodResolver(createUnitSchema),
    defaultValues: { code: '', name: '' },
  });

  const editForm = useForm<EditNameValues>({
    resolver: zodResolver(editNameSchema),
    defaultValues: { name: '' },
  });

  const createPrefixMutation = useMutation({
    mutationFn: (values: CreatePrefixValues) =>
      createSkuPrefix({ code: values.code, name: values.name }),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['master-data', 'sku-prefixes'] });
      prefixForm.reset({ code: '', name: '' });
      pushToast(`Created SKU prefix ${created.code} (${created.nextPreview}).`, 'success');
    },
  });

  const createUnitMutation = useMutation({
    mutationFn: (values: CreateUnitValues) => createUnit({ code: values.code, name: values.name }),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['master-data', 'units'] });
      unitForm.reset({ code: '', name: '' });
      pushToast(`Created unit ${created.code} (${created.name}).`, 'success');
    },
  });

  const editMutation = useMutation({
    mutationFn: async (input: { target: EditTarget; name: string }) => {
      if (input.target.kind === 'prefix') {
        return updateSkuPrefix(input.target.record.id, { name: input.name });
      }
      return updateUnit(input.target.record.id, { name: input.name });
    },
    onSuccess: (_updated, variables) => {
      if (variables.target.kind === 'prefix') {
        void queryClient.invalidateQueries({ queryKey: ['master-data', 'sku-prefixes'] });
      } else {
        void queryClient.invalidateQueries({ queryKey: ['master-data', 'units'] });
      }
      pushToast(`Updated ${variables.target.record.code}.`, 'success');
      setEditTarget(null);
    },
  });

  const toggleMutation = useMutation({
    mutationFn: async (target: ToggleTarget) => {
      if (target.kind === 'prefix') {
        return target.record.active
          ? deactivateSkuPrefix(target.record.id)
          : reactivateSkuPrefix(target.record.id);
      }
      return target.record.active
        ? deactivateUnit(target.record.id)
        : reactivateUnit(target.record.id);
    },
    onSuccess: (_updated, target) => {
      if (target.kind === 'prefix') {
        void queryClient.invalidateQueries({ queryKey: ['master-data', 'sku-prefixes'] });
      } else {
        void queryClient.invalidateQueries({ queryKey: ['master-data', 'units'] });
      }
      pushToast(
        `${target.record.active ? 'Deactivated' : 'Reactivated'} ${target.record.code}.`,
        'info',
      );
      setToggleTarget(null);
    },
  });

  const openEdit = (target: EditTarget) => {
    editMutation.reset();
    editForm.reset({ name: target.record.name });
    setEditTarget(target);
  };

  const prefixes = prefixesQuery.data ?? [];
  const units = unitsQuery.data ?? [];

  return (
    <div className="space-y-8">
      <section aria-labelledby="sku-prefixes-heading" className="space-y-4">
        <div>
          <h2 id="sku-prefixes-heading" className="text-base font-semibold text-slate-900">
            SKU Prefixes
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Define letter-only SKU prefixes for automatic sequential SKU generation.
          </p>
        </div>

        <form
          onSubmit={(e) =>
            void prefixForm.handleSubmit((values) => {
              createPrefixMutation.mutate(values);
            })(e)
          }
          className="rounded-lg border border-slate-200 bg-white p-4"
          noValidate
        >
          <ProblemBanner error={createPrefixMutation.error} className="mb-3" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="sm:col-span-3">
              <label htmlFor="prefix-code" className="block text-xs font-medium text-slate-700">
                Prefix Code
              </label>
              <input
                id="prefix-code"
                type="text"
                placeholder="MKR"
                {...prefixForm.register('code')}
                aria-invalid={Boolean(prefixForm.formState.errors.code)}
                className="mt-1 block min-h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 font-mono text-sm uppercase text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none"
              />
              {prefixForm.formState.errors.code ? (
                <p className="mt-1 text-xs text-rose-600">
                  {prefixForm.formState.errors.code.message}
                </p>
              ) : null}
            </div>

            <div className="sm:col-span-6">
              <label htmlFor="prefix-name" className="block text-xs font-medium text-slate-700">
                Prefix Name
              </label>
              <input
                id="prefix-name"
                type="text"
                placeholder="Markers & Pens"
                {...prefixForm.register('name')}
                aria-invalid={Boolean(prefixForm.formState.errors.name)}
                className="mt-1 block min-h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none"
              />
              {prefixForm.formState.errors.name ? (
                <p className="mt-1 text-xs text-rose-600">
                  {prefixForm.formState.errors.name.message}
                </p>
              ) : null}
            </div>

            <div className="flex items-end sm:col-span-3">
              <button
                type="submit"
                disabled={createPrefixMutation.isPending}
                className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-md bg-teal-700 px-3.5 py-2 text-sm font-medium text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-60"
              >
                <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span>{createPrefixMutation.isPending ? 'Adding...' : 'Add Prefix'}</span>
              </button>
            </div>
          </div>
        </form>

        <ProblemBanner error={prefixesQuery.error} />

        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          {prefixesQuery.isLoading ? (
            <TableSkeleton rows={4} columns={5} />
          ) : prefixes.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon={Tag}
                title="No SKU prefixes configured"
                description="Add a letter-only prefix above to enable automatic SKU generation."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-xs font-medium text-slate-500">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 text-left">
                      Code
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-left">
                      Name
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-left">
                      Next SKU
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-left">
                      Status
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {prefixes.map((prefix) => (
                    <tr
                      key={prefix.id}
                      className={prefix.active ? 'hover:bg-slate-50/80' : 'bg-slate-50/60 text-slate-500'}
                    >
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-slate-900">
                        {prefix.code}
                      </td>
                      <td className="px-4 py-3 font-medium">{prefix.name}</td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs text-slate-700 tabular-nums">
                          {prefix.nextPreview}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        {prefix.active ? (
                          <StatusBadge tone="emerald">Active</StatusBadge>
                        ) : (
                          <StatusBadge tone="slate">Disabled</StatusBadge>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              openEdit({ kind: 'prefix', record: prefix });
                            }}
                            aria-label={`Edit prefix ${prefix.code}`}
                            className="inline-flex min-h-9 items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                            <span>Edit</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              toggleMutation.reset();
                              setToggleTarget({ kind: 'prefix', record: prefix });
                            }}
                            aria-label={`${prefix.active ? 'Deactivate' : 'Reactivate'} prefix ${prefix.code}`}
                            className={
                              prefix.active
                                ? 'inline-flex min-h-9 items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100'
                                : 'inline-flex min-h-9 items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100'
                            }
                          >
                            {prefix.active ? (
                              <Power className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                            ) : (
                              <RotateCcw
                                className="h-3.5 w-3.5"
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                            )}
                            <span>{prefix.active ? 'Deactivate' : 'Reactivate'}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      <section aria-labelledby="units-heading" className="space-y-4">
        <div>
          <h2 id="units-heading" className="text-base font-semibold text-slate-900">
            Units
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Manage measurement units shown as quick-select options when creating or editing items.
          </p>
        </div>

        <form
          onSubmit={(e) =>
            void unitForm.handleSubmit((values) => {
              createUnitMutation.mutate(values);
            })(e)
          }
          className="rounded-lg border border-slate-200 bg-white p-4"
          noValidate
        >
          <ProblemBanner error={createUnitMutation.error} className="mb-3" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="sm:col-span-3">
              <label htmlFor="unit-code" className="block text-xs font-medium text-slate-700">
                Unit Code
              </label>
              <input
                id="unit-code"
                type="text"
                placeholder="kg"
                {...unitForm.register('code')}
                aria-invalid={Boolean(unitForm.formState.errors.code)}
                className="mt-1 block min-h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none"
              />
              {unitForm.formState.errors.code ? (
                <p className="mt-1 text-xs text-rose-600">
                  {unitForm.formState.errors.code.message}
                </p>
              ) : null}
            </div>

            <div className="sm:col-span-6">
              <label htmlFor="unit-name" className="block text-xs font-medium text-slate-700">
                Unit Name
              </label>
              <input
                id="unit-name"
                type="text"
                placeholder="Kilogram"
                {...unitForm.register('name')}
                aria-invalid={Boolean(unitForm.formState.errors.name)}
                className="mt-1 block min-h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none"
              />
              {unitForm.formState.errors.name ? (
                <p className="mt-1 text-xs text-rose-600">
                  {unitForm.formState.errors.name.message}
                </p>
              ) : null}
            </div>

            <div className="flex items-end sm:col-span-3">
              <button
                type="submit"
                disabled={createUnitMutation.isPending}
                className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-md bg-teal-700 px-3.5 py-2 text-sm font-medium text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-60"
              >
                <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span>{createUnitMutation.isPending ? 'Adding...' : 'Add Unit'}</span>
              </button>
            </div>
          </div>
        </form>

        <ProblemBanner error={unitsQuery.error} />

        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          {unitsQuery.isLoading ? (
            <TableSkeleton rows={4} columns={4} />
          ) : units.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon={Ruler}
                title="No units configured"
                description="Add a measurement unit above (e.g. pcs, kg, liter)."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-xs font-medium text-slate-500">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 text-left">
                      Code
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-left">
                      Name
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-left">
                      Status
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {units.map((unit) => (
                    <tr
                      key={unit.id}
                      className={unit.active ? 'hover:bg-slate-50/80' : 'bg-slate-50/60 text-slate-500'}
                    >
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-slate-900">
                        {unit.code}
                      </td>
                      <td className="px-4 py-3 font-medium">{unit.name}</td>
                      <td className="whitespace-nowrap px-4 py-3">
                        {unit.active ? (
                          <StatusBadge tone="emerald">Active</StatusBadge>
                        ) : (
                          <StatusBadge tone="slate">Disabled</StatusBadge>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              openEdit({ kind: 'unit', record: unit });
                            }}
                            aria-label={`Edit unit ${unit.code}`}
                            className="inline-flex min-h-9 items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                            <span>Edit</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              toggleMutation.reset();
                              setToggleTarget({ kind: 'unit', record: unit });
                            }}
                            aria-label={`${unit.active ? 'Deactivate' : 'Reactivate'} unit ${unit.code}`}
                            className={
                              unit.active
                                ? 'inline-flex min-h-9 items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100'
                                : 'inline-flex min-h-9 items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100'
                            }
                          >
                            {unit.active ? (
                              <Power className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                            ) : (
                              <RotateCcw
                                className="h-3.5 w-3.5"
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                            )}
                            <span>{unit.active ? 'Deactivate' : 'Reactivate'}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      <ModalDialog
        open={Boolean(editTarget)}
        title={
          editTarget
            ? `Edit ${editTarget.kind === 'prefix' ? 'SKU Prefix' : 'Unit'} (${editTarget.record.code})`
            : 'Edit'
        }
        onClose={() => {
          setEditTarget(null);
        }}
        maxWidthClassName="max-w-md"
      >
        <form
          onSubmit={(e) =>
            void editForm.handleSubmit((values) => {
              if (!editTarget) return;
              editMutation.mutate({ target: editTarget, name: values.name });
            })(e)
          }
          className="space-y-4"
          noValidate
        >
          <ProblemBanner error={editMutation.error} />
          <div>
            <label htmlFor="edit-master-name" className="block text-sm font-medium text-slate-700">
              Name
            </label>
            <input
              id="edit-master-name"
              type="text"
              {...editForm.register('name')}
              aria-invalid={Boolean(editForm.formState.errors.name)}
              className="mt-1 block min-h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none"
            />
            {editForm.formState.errors.name ? (
              <p className="mt-1 text-xs text-rose-600">{editForm.formState.errors.name.message}</p>
            ) : null}
          </div>
          <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => {
                setEditTarget(null);
              }}
              disabled={editMutation.isPending}
              className="min-h-10 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={editMutation.isPending}
              className="min-h-10 rounded-md bg-teal-700 px-3.5 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
            >
              {editMutation.isPending ? 'Saving...' : 'Save changes'}
            </button>
          </div>
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        title={
          toggleTarget
            ? `${toggleTarget.record.active ? 'Deactivate' : 'Reactivate'} ${toggleTarget.record.code}`
            : ''
        }
        description={
          toggleTarget
            ? toggleTarget.record.active
              ? `Deactivating ${toggleTarget.record.code} hides it from new item creation without affecting existing items.`
              : `Reactivating ${toggleTarget.record.code} makes it available again when creating items.`
            : ''
        }
        confirmLabel={toggleTarget?.record.active ? 'Deactivate' : 'Reactivate'}
        tone={toggleTarget?.record.active ? 'rose' : 'teal'}
        isPending={toggleMutation.isPending}
        error={toggleMutation.error}
        onCancel={() => {
          setToggleTarget(null);
        }}
        onConfirm={() => {
          if (toggleTarget) {
            toggleMutation.mutate(toggleTarget);
          }
        }}
      />
    </div>
  );
}
