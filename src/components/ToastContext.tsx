import { CheckCircle2, Info, TriangleAlert, X } from 'lucide-react';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import {
  ToastContext,
  type ToastContextValue,
  type ToastMessage,
  type ToastTone,
} from './toastStore';

const TONE_STYLES: Record<ToastTone, string> = {
  info: 'border-indigo-200 bg-white text-slate-900',
  success: 'border-emerald-200 bg-white text-slate-900',
  warning: 'border-amber-200 bg-white text-slate-900',
};

function ToastIcon({ tone }: { tone: ToastTone }) {
  if (tone === 'success') {
    return (
      <CheckCircle2
        className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
        strokeWidth={1.75}
        aria-hidden="true"
      />
    );
  }
  if (tone === 'warning') {
    return (
      <TriangleAlert
        className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
        strokeWidth={1.75}
        aria-hidden="true"
      />
    );
  }
  return (
    <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" strokeWidth={1.75} aria-hidden="true" />
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((current) => current.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (message: string, tone: ToastTone = 'info') => {
      const id =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

      setToasts((current) => [...current, { id, tone, message }]);
      window.setTimeout(() => {
        dismiss(id);
      }, 5000);
    },
    [dismiss],
  );

  const value = useMemo<ToastContextValue>(() => ({ pushToast }), [pushToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-sm shadow-sm ${TONE_STYLES[toast.tone]}`}
          >
            <ToastIcon tone={toast.tone} />
            <p className="min-w-0 flex-1 text-sm text-slate-800">{toast.message}</p>
            <button
              type="button"
              onClick={() => {
                dismiss(toast.id);
              }}
              aria-label="Dismiss notification"
              className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
