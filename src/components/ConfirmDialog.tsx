import { COPY } from '../copy/id';
import { ModalDialog } from './ModalDialog';
import { ProblemBanner } from './ProblemBanner';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  tone?: 'teal' | 'rose';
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
  tone = 'teal',
  isPending = false,
  error,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  const buttonStyle =
    tone === 'rose'
      ? 'bg-rose-600 hover:bg-rose-700 focus-visible:outline-rose-600'
      : 'bg-teal-700 hover:bg-teal-800 focus-visible:outline-teal-700';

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
            className="min-h-10 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-60"
          >
            {COPY.common.cancel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isPending}
            className={`min-h-10 rounded-md px-3.5 py-2 text-sm font-medium text-white focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${buttonStyle}`}
          >
            {isPending ? COPY.common.working : confirmLabel}
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}
