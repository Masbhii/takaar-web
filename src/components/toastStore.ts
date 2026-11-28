import { createContext, useContext } from 'react';

export type ToastTone = 'info' | 'success' | 'warning';

export interface ToastMessage {
  id: string;
  tone: ToastTone;
  message: string;
}

export interface ToastContextValue {
  pushToast: (message: string, tone?: ToastTone) => void;
}

export const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
}
