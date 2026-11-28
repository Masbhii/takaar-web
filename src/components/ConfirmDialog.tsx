import { ModalDialog } from './ModalDialog';
import { ProblemBanner } from './ProblemBanner';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  tone?: 'indigo' | 'rose';
  isPending?: boolean;
  error?: unknown;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  tone = 'indigo',
  isPending = false,
  error,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  const buttonStyle =
    tone === 'rose'
      ? 'bg-rose-600 hover:bg-rose-700 focus-visible:outline-rose-600'
      : 'bg-indigo-600 hover:bg-indigo-700 focus-visible:outline-indigo-600';

  return (
    <ModalDialog open={open} title={title} onClose={onCancel} maxWidthClassName="max-w-md">
      <div className="space-y-4">
        <p className="text-sm text-slate-600">{description}</p>
        <ProblemBanner error={error} />
        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={isPending}
            className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isPending}
            className={`rounded-md px-3.5 py-2 text-sm font-medium text-white focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${buttonStyle}`}
          >
            {isPending ? 'Working...' : confirmLabel}
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}
