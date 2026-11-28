import { useMutation, useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  Barcode,
  Download,
  FileText,
  Printer,
  QrCode,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { listItems } from '../../api/endpoints/items';
import { fetchLabelsPdf } from '../../api/endpoints/labels';
import type { LabelType } from '../../api/types';
import { useAuth } from '../../auth/authContextStore';
import { EmptyState } from '../../components/EmptyState';
import { ProblemBanner } from '../../components/ProblemBanner';
import { useToast } from '../../components/toastStore';
import { SheetPositionGrid } from './SheetPositionGrid';

const MAX_LABELS = 500;
const MAX_COPIES = 100;

export function LabelsPage() {
  const { user, hasRole } = useAuth();
  const canPrint = hasRole('ADMIN', 'STAFF');
  const { pushToast } = useToast();

  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [labelType, setLabelType] = useState<LabelType>('CODE128');
  const [copies, setCopies] = useState(1);
  const [startPosition, setStartPosition] = useState(0);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
    }, 200);
    return () => {
      window.clearTimeout(timer);
    };
  }, [searchInput]);

  useEffect(() => {
    return () => {
      if (pdfUrl) {
        URL.revokeObjectURL(pdfUrl);
      }
    };
  }, [pdfUrl]);

  const itemsQuery = useQuery({
    queryKey: ['items', 'labels-picker', debouncedQuery],
    queryFn: () =>
      listItems({
        active: true,
        q: debouncedQuery || undefined,
        limit: 100,
      }),
    enabled: canPrint,
  });

  const generateMutation = useMutation({
    mutationFn: () =>
      fetchLabelsPdf({
        itemIds: selectedIds,
        copies,
        type: labelType,
        startPosition,
      }),
    onSuccess: (blob) => {
      const nextUrl = URL.createObjectURL(blob);
      setPdfUrl((previousUrl) => {
        if (previousUrl) {
          URL.revokeObjectURL(previousUrl);
        }
        return nextUrl;
      });
      pushToast(`Generated PDF with ${selectedIds.length * copies} label(s).`, 'success');
    },
  });

  if (!canPrint) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-amber-200 bg-amber-50 text-amber-700">
            <ShieldAlert className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Label printing restricted</h2>
            <p className="mt-1 text-sm text-slate-600">
              Your current role ({user?.role ?? 'VIEWER'}) has read-only access. Generating barcode
              and QR label PDFs requires a STAFF or ADMIN account.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const visibleItems = itemsQuery.data?.items ?? [];
  const selectedSet = new Set(selectedIds);
  const safeCopies = Number.isFinite(copies) && copies >= 1 ? Math.min(copies, MAX_COPIES) : 0;
  const totalLabels = selectedIds.length * safeCopies;
  const exceedsLimit = totalLabels > MAX_LABELS;
  const canGenerate =
    selectedIds.length > 0 &&
    safeCopies >= 1 &&
    !exceedsLimit &&
    !generateMutation.isPending;

  const toggleItem = (id: number) => {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((existing) => existing !== id) : [...current, id],
    );
  };

  const selectAllVisible = () => {
    setSelectedIds((current) => {
      const merged = new Set(current);
      for (const item of visibleItems) {
        merged.add(item.id);
      }
      return Array.from(merged);
    });
  };

  const clearSelection = () => {
    setSelectedIds([]);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white lg:col-span-5">
          <div className="space-y-3 border-b border-slate-200 p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">1. Select Items</h2>
              <span className="text-xs font-medium text-indigo-700 tabular-nums">
                {selectedIds.length} selected
              </span>
            </div>

            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(event) => {
                  setSearchInput(event.target.value);
                }}
                placeholder="Filter active items by SKU or name..."
                aria-label="Filter items for labels"
                className="block w-full rounded-md border border-slate-300 bg-white py-1.5 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/20 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={selectAllVisible}
                disabled={visibleItems.length === 0}
                className="font-medium text-indigo-600 hover:text-indigo-800 disabled:opacity-50"
              >
                Select visible ({visibleItems.length})
              </button>
              <span className="text-slate-300">|</span>
              <button
                type="button"
                onClick={clearSelection}
                disabled={selectedIds.length === 0}
                className="font-medium text-slate-600 hover:text-slate-900 disabled:opacity-50"
              >
                Clear selection
              </button>
            </div>
          </div>

          <div className="max-h-96 flex-1 overflow-y-auto">
            {itemsQuery.error ? (
              <div className="p-4">
                <ProblemBanner error={itemsQuery.error} />
              </div>
            ) : itemsQuery.isLoading ? (
              <div className="p-4 text-sm text-slate-500">Loading active items...</div>
            ) : visibleItems.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  icon={Barcode}
                  title="No active items found"
                  description="Adjust your search filter to select items for label printing."
                />
              </div>
            ) : (
              <ul className="divide-y divide-slate-200">
                {visibleItems.map((item) => {
                  const checked = selectedSet.has(item.id);
                  return (
                    <li key={item.id}>
                      <label
                        className={`flex cursor-pointer items-center gap-3 px-4 py-2.5 text-sm transition-colors ${
                          checked ? 'bg-indigo-50/50' : 'hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            toggleItem(item.id);
                          }}
                          className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="font-mono text-xs font-medium text-slate-900">{item.sku}</p>
                          <p className="truncate text-xs text-slate-600">{item.name}</p>
                        </div>
                        <span className="shrink-0 text-xs text-slate-500 tabular-nums">
                          {item.quantity} {item.unit}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>

        <section className="space-y-5 rounded-lg border border-slate-200 bg-white p-5 lg:col-span-7">
          <h2 className="text-sm font-semibold text-slate-900">2. Configure Sheet & Symbology</h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <span className="block text-xs font-medium text-slate-700">Barcode Type</span>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setLabelType('CODE128');
                  }}
                  aria-pressed={labelType === 'CODE128'}
                  className={`flex items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium transition-colors ${
                    labelType === 'CODE128'
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Barcode className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>Code 128</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLabelType('QR');
                  }}
                  aria-pressed={labelType === 'QR'}
                  className={`flex items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium transition-colors ${
                    labelType === 'QR'
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <QrCode className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>QR Code</span>
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="labels-copies" className="block text-xs font-medium text-slate-700">
                Copies per Item (1–{MAX_COPIES})
              </label>
              <input
                id="labels-copies"
                type="number"
                min={1}
                max={MAX_COPIES}
                step={1}
                value={copies}
                onChange={(event) => {
                  const parsed = Number(event.target.value);
                  setCopies(Number.isNaN(parsed) ? 0 : Math.trunc(parsed));
                }}
                className="mt-1.5 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/20 focus:outline-none"
              />
            </div>
          </div>

          <SheetPositionGrid
            startPosition={startPosition}
            totalLabels={totalLabels}
            onSelectPosition={setStartPosition}
          />

          <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="text-slate-600">Total labels to generate</span>
              <span
                className={`font-semibold tabular-nums ${
                  exceedsLimit ? 'text-rose-700' : 'text-slate-900'
                }`}
              >
                {totalLabels} / {MAX_LABELS}
              </span>
            </div>
            {exceedsLimit ? (
              <div
                role="alert"
                className="mt-2 flex items-start gap-2 text-xs font-medium text-rose-700"
              >
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                <span>
                  Maximum {MAX_LABELS} labels per PDF request (requested {totalLabels}). Reduce
                  selected items or copies per item.
                </span>
              </div>
            ) : null}
          </div>

          <ProblemBanner error={generateMutation.error} />

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 pt-4">
            {pdfUrl ? (
              <a
                href={pdfUrl}
                download={`takaar-labels-${labelType.toLowerCase()}.pdf`}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              >
                <Download className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Download PDF</span>
              </a>
            ) : null}

            <button
              type="button"
              disabled={!canGenerate}
              onClick={() => {
                generateMutation.mutate();
              }}
              className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Printer className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>{generateMutation.isPending ? 'Generating PDF...' : 'Generate PDF'}</span>
            </button>
          </div>
        </section>
      </div>

      {pdfUrl ? (
        <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-slate-500" strokeWidth={1.75} aria-hidden="true" />
              <h2 className="text-sm font-semibold text-slate-900">PDF Preview</h2>
            </div>
            <a
              href={pdfUrl}
              download={`takaar-labels-${labelType.toLowerCase()}.pdf`}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-800"
            >
              Download PDF
            </a>
          </div>
          <iframe
            src={pdfUrl}
            title="Generated label sheet PDF preview"
            className="h-[600px] w-full border-0 bg-slate-100"
          />
        </section>
      ) : null}
    </div>
  );
}
