import { useMutation, useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  Barcode,
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  Printer,
  QrCode,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { listItems } from '../../api/endpoints/items';
import { fetchLabelsPdf } from '../../api/endpoints/labels';
import type { LabelType } from '../../api/types';
import { useAuth } from '../../auth/authContextStore';
import { EmptyState } from '../../components/EmptyState';
import { ProblemBanner } from '../../components/ProblemBanner';
import { useToast } from '../../components/toastStore';
import { COPY } from '../../copy/id';
import { SheetPositionGrid } from './SheetPositionGrid';

const MAX_LABELS = 500;
const MAX_COPIES = 100;
const STICKERS_PER_PAGE = 24;

export function LabelsPage() {
  const { hasRole } = useAuth();
  const canPrint = hasRole('ADMIN', 'STAFF');
  const { pushToast } = useToast();

  const [searchParams] = useSearchParams();
  const initialItemIdParam = Number(searchParams.get('itemId'));
  const initialSelected =
    Number.isInteger(initialItemIdParam) && initialItemIdParam > 0 ? [initialItemIdParam] : [];

  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<number[]>(initialSelected);
  const [labelType, setLabelType] = useState<LabelType>('CODE128');
  const [copies, setCopies] = useState(1);
  const [partialSheetOpen, setPartialSheetOpen] = useState(false);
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
      pushToast(COPY.labels.generatedToast(selectedIds.length * copies), 'success');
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
            <h2 className="text-sm font-semibold text-slate-900">{COPY.labels.restrictedTitle}</h2>
            <p className="mt-1 text-sm text-slate-600">{COPY.roleHints.viewerReadOnlyLabels}</p>
          </div>
        </div>
      </div>
    );
  }

  const visibleItems = itemsQuery.data?.items ?? [];
  const selectedSet = new Set(selectedIds);
  const safeCopies = Number.isFinite(copies) && copies >= 1 ? Math.min(copies, MAX_COPIES) : 0;
  const totalLabels = selectedIds.length * safeCopies;
  const totalPages =
    totalLabels > 0 ? Math.ceil((startPosition + totalLabels) / STICKERS_PER_PAGE) : 0;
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
              <h2 className="text-sm font-semibold text-slate-900">{COPY.labels.step1Title}</h2>
              <span className="text-xs font-medium text-teal-800 tabular-nums">
                {COPY.labels.selectedCount(selectedIds.length)}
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
                placeholder={COPY.labels.searchPlaceholder}
                aria-label={COPY.labels.searchAria}
                className="block min-h-11 w-full rounded-md border border-slate-300 bg-white py-1.5 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={selectAllVisible}
                disabled={visibleItems.length === 0}
                className="font-medium text-teal-700 hover:text-teal-900 disabled:opacity-50"
              >
                {COPY.labels.selectVisible(visibleItems.length)}
              </button>
              <span className="text-slate-300">|</span>
              <button
                type="button"
                onClick={clearSelection}
                disabled={selectedIds.length === 0}
                className="font-medium text-slate-600 hover:text-slate-900 disabled:opacity-50"
              >
                {COPY.labels.clearSelection}
              </button>
            </div>
          </div>

          <div className="max-h-96 flex-1 overflow-y-auto">
            {itemsQuery.error ? (
              <div className="p-4">
                <ProblemBanner error={itemsQuery.error} />
              </div>
            ) : itemsQuery.isLoading ? (
              <div className="p-4 text-sm text-slate-500">{COPY.common.loading}</div>
            ) : visibleItems.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  icon={Barcode}
                  title={COPY.labels.emptyItemsTitle}
                  description={COPY.labels.emptyItemsDesc}
                />
              </div>
            ) : (
              <ul className="divide-y divide-slate-200">
                {visibleItems.map((item) => {
                  const checked = selectedSet.has(item.id);
                  return (
                    <li key={item.id}>
                      <label
                        className={`flex min-h-11 cursor-pointer items-center gap-3 px-4 py-2.5 text-sm transition-colors ${
                          checked ? 'bg-teal-50/50' : 'hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            toggleItem(item.id);
                          }}
                          className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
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
          <h2 className="text-sm font-semibold text-slate-900">{COPY.labels.step2Title}</h2>

          <div className="space-y-4">
            <div>
              <span className="block text-xs font-medium text-slate-700">
                {COPY.labels.barcodeTypeLabel}
              </span>
              <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    setLabelType('CODE128');
                  }}
                  aria-pressed={labelType === 'CODE128'}
                  className={`flex min-h-14 items-start gap-2.5 rounded-md border px-3 py-2.5 text-left transition-colors ${
                    labelType === 'CODE128'
                      ? 'border-teal-700 bg-teal-50 text-teal-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Barcode className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <div>
                    <span className="block text-xs font-semibold">{COPY.labels.code128}</span>
                    <span className="mt-0.5 block text-[11px] text-slate-500">
                      {COPY.labels.code128Hint}
                    </span>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLabelType('QR');
                  }}
                  aria-pressed={labelType === 'QR'}
                  className={`flex min-h-14 items-start gap-2.5 rounded-md border px-3 py-2.5 text-left transition-colors ${
                    labelType === 'QR'
                      ? 'border-teal-700 bg-teal-50 text-teal-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <QrCode className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <div>
                    <span className="block text-xs font-semibold">{COPY.labels.qrCode}</span>
                    <span className="mt-0.5 block text-[11px] text-slate-500">
                      {COPY.labels.qrHint}
                    </span>
                  </div>
                </button>
              </div>
            </div>

            <div className="max-w-xs">
              <label htmlFor="labels-copies" className="block text-xs font-medium text-slate-700">
                {COPY.labels.copiesLabel(MAX_COPIES)}
              </label>
              <input
                id="labels-copies"
                type="number"
                inputMode="numeric"
                min={1}
                max={MAX_COPIES}
                step={1}
                value={copies}
                onChange={(event) => {
                  const parsed = Number(event.target.value);
                  setCopies(Number.isNaN(parsed) ? 0 : Math.trunc(parsed));
                }}
                className="mt-1.5 block min-h-11 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none"
              />
            </div>
          </div>

          <div className="rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => {
                setPartialSheetOpen((prev) => !prev);
              }}
              aria-expanded={partialSheetOpen}
              className="flex min-h-11 w-full items-center justify-between gap-2 px-4 py-2.5 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <span>
                {COPY.labels.partialSheetToggle}
                {startPosition > 0 ? ` (${COPY.labels.gridCurrentPosition(startPosition)})` : ''}
              </span>
              {partialSheetOpen ? (
                <ChevronUp className="h-4 w-4 shrink-0 text-slate-500" strokeWidth={1.75} />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0 text-slate-500" strokeWidth={1.75} />
              )}
            </button>

            {partialSheetOpen ? (
              <div className="border-t border-slate-200 p-4">
                <SheetPositionGrid
                  startPosition={startPosition}
                  totalLabels={totalLabels}
                  onSelectPosition={setStartPosition}
                />
              </div>
            ) : null}
          </div>

          <div className="space-y-2 border-t border-slate-200 pt-4">
            <h3 className="text-sm font-semibold text-slate-900">{COPY.labels.step3Title}</h3>

            <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="text-slate-600">{COPY.labels.totalLabelsLabel}</span>
                <span
                  className={`font-semibold tabular-nums ${
                    exceedsLimit ? 'text-rose-700' : 'text-slate-900'
                  }`}
                >
                  {COPY.labels.summaryText(totalLabels, totalPages)}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500">{COPY.labels.printScaleTip}</p>

              {exceedsLimit ? (
                <div
                  role="alert"
                  className="mt-2 flex items-start gap-2 text-xs font-medium text-rose-700"
                >
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                  <span>{COPY.labels.limitExceeded(MAX_LABELS, totalLabels)}</span>
                </div>
              ) : null}
            </div>

            <ProblemBanner error={generateMutation.error} />

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              {pdfUrl ? (
                <a
                  href={pdfUrl}
                  download={`takar-label-${labelType.toLowerCase()}.pdf`}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                >
                  <Download className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>{COPY.labels.downloadPdf}</span>
                </a>
              ) : null}

              <button
                type="button"
                disabled={!canGenerate}
                onClick={() => {
                  generateMutation.mutate();
                }}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Printer className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span>
                  {generateMutation.isPending ? COPY.labels.generatingPdf : COPY.labels.generatePdf}
                </span>
              </button>
            </div>
          </div>
        </section>
      </div>

      {pdfUrl ? (
        <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-slate-500" strokeWidth={1.75} aria-hidden="true" />
              <h2 className="text-sm font-semibold text-slate-900">{COPY.labels.previewTitle}</h2>
            </div>
            <a
              href={pdfUrl}
              download={`takar-label-${labelType.toLowerCase()}.pdf`}
              className="text-xs font-medium text-teal-700 hover:text-teal-900"
            >
              {COPY.labels.downloadPdf}
            </a>
          </div>
          <iframe
            src={pdfUrl}
            title={COPY.labels.previewIframeTitle}
            className="h-[600px] w-full border-0 bg-slate-100"
          />
        </section>
      ) : null}
    </div>
  );
}
