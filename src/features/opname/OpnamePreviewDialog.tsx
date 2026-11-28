import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { useEffect } from 'react';
import { ApiError } from '../../api/client';
import { completeOpnameSession, previewOpnameSession } from '../../api/endpoints/opname';
import type { OpnameConflict, OpnameCountLine } from '../../api/types';
import { useAuth } from '../../auth/authContextStore';
import { ModalDialog } from '../../components/ModalDialog';
import { ProblemBanner } from '../../components/ProblemBanner';
import { useToast } from '../../components/toastStore';
import { formatSignedDelta } from '../../utils/format';

interface OpnamePreviewDialogProps {
  open: boolean;
  sessionId: number;
  lines: OpnameCountLine[];
  onClose: () => void;
  onConflictsDetected: (conflicts: OpnameConflict[]) => void;
}

export function OpnamePreviewDialog({
  open,
  sessionId,
  lines,
  onClose,
  onConflictsDetected,
}: OpnamePreviewDialogProps) {
  const { hasRole } = useAuth();
  const isAdmin = hasRole('ADMIN');
  const queryClient = useQueryClient();
  const { pushToast } = useToast();

  const previewQuery = useQuery({
    queryKey: ['opname', 'session', sessionId, 'preview'],
    queryFn: () => previewOpnameSession(sessionId),
    enabled: open,
    staleTime: 0,
  });

  useEffect(() => {
    if (previewQuery.data) {
      onConflictsDetected(previewQuery.data.conflicts);
    }
  }, [previewQuery.data, onConflictsDetected]);

  const completeMutation = useMutation({
    mutationFn: () => completeOpnameSession(sessionId),
    onSuccess: (result) => {
      onConflictsDetected([]);
      void queryClient.invalidateQueries({ queryKey: ['opname'] });
      void queryClient.invalidateQueries({ queryKey: ['items'] });
      void queryClient.invalidateQueries({ queryKey: ['movements'] });
      void queryClient.invalidateQueries({ queryKey: ['alerts'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      pushToast(
        `Completed opname session "${result.session.name}" with ${result.adjustments.length} adjustment(s).`,
        'success',
      );
      onClose();
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === 'OPNAME_CONFLICT') {
        onConflictsDetected(error.conflicts);
      }
    },
  });

  const lineByItemId = new Map<number, OpnameCountLine>(lines.map((line) => [line.itemId, line]));
  const preview = previewQuery.data;

  const conflictError =
    completeMutation.error instanceof ApiError && completeMutation.error.code === 'OPNAME_CONFLICT'
      ? completeMutation.error
      : null;

  const activeConflicts =
    conflictError && conflictError.conflicts.length > 0
      ? conflictError.conflicts
      : (preview?.conflicts ?? []);

  const canComplete = Boolean(preview?.canComplete) && activeConflicts.length === 0;

  return (
    <ModalDialog
      open={open}
      title="Opname Completion Preview"
      description="Dry-run summary of stock adjustments before committing changes to the ledger."
      onClose={onClose}
      maxWidthClassName="max-w-2xl"
    >
      <div className="space-y-4">
        <ProblemBanner error={previewQuery.error} />
        {completeMutation.error && !conflictError ? (
          <ProblemBanner error={completeMutation.error} />
        ) : null}

        {previewQuery.isLoading ? (
          <p className="text-sm text-slate-500">Running completion preview...</p>
        ) : preview ? (
          <>
            {activeConflicts.length > 0 ? (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-rose-950">
                      Completion blocked: {activeConflicts.length} stock conflict(s) detected
                    </p>
                    <p className="mt-0.5 text-xs text-rose-800">
                      Current available stock changed since counting. Close this preview and enter a
                      recount for the highlighted item(s).
                    </p>

                    <div className="mt-3 overflow-x-auto rounded border border-rose-200 bg-white">
                      <table className="min-w-full divide-y divide-rose-200 text-xs">
                        <thead className="bg-rose-50/70 font-medium text-rose-800">
                          <tr>
                            <th scope="col" className="px-3 py-2 text-left">
                              Item
                            </th>
                            <th scope="col" className="px-3 py-2 text-right">
                              Planned Variance
                            </th>
                            <th scope="col" className="px-3 py-2 text-right">
                              Available Stock
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-rose-100">
                          {activeConflicts.map((conflict) => {
                            const line = lineByItemId.get(conflict.itemId);
                            return (
                              <tr key={conflict.itemId}>
                                <td className="px-3 py-2 font-mono text-rose-900">
                                  {line ? `${line.sku} — ${line.itemName}` : `Item #${conflict.itemId}`}
                                </td>
                                <td className="px-3 py-2 text-right font-semibold text-rose-700 tabular-nums">
                                  {formatSignedDelta(conflict.variance)}
                                </td>
                                <td className="px-3 py-2 text-right font-medium text-slate-900 tabular-nums">
                                  {conflict.available}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <div>
                  <p className="font-medium text-emerald-950">Ready to complete</p>
                  <p className="mt-0.5 text-xs text-emerald-800">
                    No stock conflicts detected.{' '}
                    {preview.adjustments.length === 0
                      ? 'No stock adjustments are required.'
                      : `${preview.adjustments.length} ledger adjustment(s) will be posted atomically.`}
                  </p>
                </div>
              </div>
            )}

            <div>
              <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Planned Adjustments ({preview.adjustments.length})
              </h3>
              {preview.adjustments.length === 0 ? (
                <p className="mt-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-600">
                  All counted items match current system quantities.
                </p>
              ) : (
                <div className="mt-2 max-h-60 overflow-y-auto rounded-md border border-slate-200">
                  <table className="min-w-full divide-y divide-slate-200 text-sm">
                    <thead className="bg-slate-50 text-xs font-medium text-slate-500">
                      <tr>
                        <th scope="col" className="px-3 py-2 text-left">
                          Item
                        </th>
                        <th scope="col" className="px-3 py-2 text-right">
                          Adjustment Delta
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white">
                      {preview.adjustments.map((adjustment) => {
                        const line = lineByItemId.get(adjustment.itemId);
                        return (
                          <tr key={adjustment.itemId}>
                            <td className="px-3 py-2 text-xs text-slate-900">
                              {line ? (
                                <>
                                  <span className="font-mono font-medium">{line.sku}</span>{' '}
                                  <span className="text-slate-600">{line.itemName}</span>
                                </>
                              ) : (
                                <span className="font-mono">Item #{adjustment.itemId}</span>
                              )}
                            </td>
                            <td
                              className={`px-3 py-2 text-right font-medium tabular-nums ${
                                adjustment.delta >= 0 ? 'text-emerald-600' : 'text-rose-600'
                              }`}
                            >
                              {formatSignedDelta(adjustment.delta)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        ) : null}

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={completeMutation.isPending}
            className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            {activeConflicts.length > 0 ? 'Close to recount' : 'Close'}
          </button>

          {isAdmin ? (
            <button
              type="button"
              disabled={!canComplete || completeMutation.isPending || previewQuery.isLoading}
              onClick={() => {
                completeMutation.mutate();
              }}
              className="rounded-md bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {completeMutation.isPending ? 'Completing...' : 'Complete Session'}
            </button>
          ) : null}
        </div>
      </div>
    </ModalDialog>
  );
}
