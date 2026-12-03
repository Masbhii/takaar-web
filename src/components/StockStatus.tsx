import { AlertTriangle, Ban, CheckCircle2, XCircle } from 'lucide-react';
import { COPY } from '../copy/id';

export type StockStatusKind = 'safe' | 'low' | 'empty' | 'inactive';

function deriveStockStatus(item: {
  active: boolean;
  quantity: number;
  lowStock: boolean;
}): StockStatusKind {
  if (!item.active) return 'inactive';
  if (item.quantity <= 0) return 'empty';
  if (item.lowStock) return 'low';
  return 'safe';
}

const STATUS_STYLE: Record<StockStatusKind, string> = {
  safe: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  low: 'border-amber-200 bg-amber-50 text-amber-800',
  empty: 'border-rose-200 bg-rose-50 text-rose-800',
  inactive: 'border-slate-200 bg-slate-100 text-slate-600',
};

interface StockStatusProps {
  active: boolean;
  quantity: number;
  lowStock: boolean;
  className?: string;
}

export function StockStatus({ active, quantity, lowStock, className = '' }: StockStatusProps) {
  const kind = deriveStockStatus({ active, quantity, lowStock });

  const Icon =
    kind === 'inactive'
      ? Ban
      : kind === 'empty'
        ? XCircle
        : kind === 'low'
          ? AlertTriangle
          : CheckCircle2;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium ${STATUS_STYLE[kind]} ${className}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      <span>{COPY.stockStatus[kind]}</span>
    </span>
  );
}
