import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  Barcode,
  ClipboardCheck,
  ExternalLink,
  FileSpreadsheet,
  Lock,
  Package,
  ShieldCheck,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { getApiBaseUrl } from '../../api/client';
import { useAuth } from '../../auth/authContextStore';
import { Reveal, RevealItem, RevealStagger } from '../../components/Reveal';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Add Items',
    description:
      'Create catalog items with dynamic SKU prefixes like MKR-001 or manual SKUs, reusable units, and minimum stock thresholds.',
    icon: Package,
  },
  {
    step: '02',
    title: 'Record Stock In / Out',
    description:
      'Submit stock receipts, dispatches, and corrections with Idempotency-Key replay protection and live balance previews.',
    icon: ArrowLeftRight,
  },
  {
    step: '03',
    title: 'Low-Stock Alerts',
    description:
      'Alerts open once when an item crosses at or below its minimum level, keeping live restock lists distinct from history.',
    icon: AlertTriangle,
  },
  {
    step: '04',
    title: 'Physical Count (Opname)',
    description:
      'Run guided stocktakes with default blind count for staff, dry-run variance previews, and atomic rollback on conflict.',
    icon: ClipboardCheck,
  },
  {
    step: '05',
    title: 'Labels & CSV Export',
    description:
      'Generate A4 vector Code 128 or QR sticker sheets from any start position and stream formula-safe CSV exports.',
    icon: Barcode,
  },
] as const;

const CAPABILITIES = [
  {
    eyebrow: 'Concurrency Safety',
    title: 'Zero Oversell Under Concurrency',
    description:
      'Every stock deduction locks the item row inside a database transaction and validates available balance before committing. Parallel checkout requests cannot drive stock negative, and Idempotency-Key headers make network retries safe.',
    points: [
      'Pessimistic row locking on stock mutations',
      'Deterministic 409 INSUFFICIENT_STOCK with available vs requested counts',
      'Safe replay via Idempotency-Key and Idempotency-Replayed headers',
    ],
    icon: ShieldCheck,
    previewTitle: 'POST /api/v1/items/1/movements',
    previewLines: [
      'Idempotency-Key: 9b2d7c10-4e3a-4b11-a2f8',
      'Status: 409 Conflict (INSUFFICIENT_STOCK)',
      'available: 12  |  requested: 50',
    ],
  },
  {
    eyebrow: 'Auditability',
    title: 'Immutable Audit Ledger',
    description:
      'Stock quantities are never overwritten in place. Every receipt, dispatch, correction, and opname adjustment is recorded as an append-only ledger entry with actor, timestamp, reference, and resulting balance.',
    points: [
      'Database-enforced append-only movement history',
      'Explicit Correction entries referencing prior movement IDs',
      'Master-data audit trail capturing field-level item changes',
    ],
    icon: Lock,
    previewTitle: 'Ledger Entry #1042',
    previewLines: [
      'SKU: MKR-001  |  Type: OUT  |  Delta: -12',
      'Balance After: 28 pcs  |  Actor: staff',
      'Reference: SO-1004  |  Immutable record',
    ],
  },
  {
    eyebrow: 'Physical Reconciliation',
    title: 'Guided Stock Opname',
    description:
      'Warehouse staff count items inline without dropdown friction while system quantities stay hidden by default to prevent bias. Before applying adjustments, admins inspect a dry-run preview that flags any mid-count stock conflicts.',
    points: [
      '4-step workflow: Start, Count, Review, Complete',
      'Blind count enabled by default for Staff accounts',
      'Dry-run preview matches atomic completion 1:1',
    ],
    icon: ClipboardCheck,
    previewTitle: 'Opname Dry-Run Preview',
    previewLines: [
      'MKR-001: System 40 -> Counted 38 (Delta -2)',
      'TAPE-48MM: System 8 -> Counted 8 (No change)',
      'Conflicts: 0  |  Ready to apply atomically',
    ],
  },
  {
    eyebrow: 'Print & Reporting',
    title: 'Vector Barcode/QR Labels & Streaming CSV',
    description:
      'Generate crisp A4 3x8 sticker PDFs using PDFBox and ZXing with support for partially used sheets. Export filtered item catalogs and movement histories as authenticated, formula-safe CSV streams.',
    points: [
      'Code 128 and QR vector rendering up to 500 labels per PDF',
      'Visual A4 sheet start-position picker for partial sticker sheets',
      'Authenticated CSV exports honoring active search and date filters',
    ],
    icon: FileSpreadsheet,
    previewTitle: 'GET /api/v1/labels/pdf',
    previewLines: [
      'type=QR & copies=4 & startPosition=3',
      'Output: application/pdf (A4 3x8 grid)',
      'Export: GET /api/v1/items/export.csv',
    ],
  },
] as const;

const PROOF_STATS = [
  {
    value: '133',
    label: 'Automated unit, WebMvc, PDF & ArchUnit tests',
  },
  {
    value: '19',
    label: 'PostgreSQL 16 Testcontainers & concurrency ITs',
  },
  {
    value: '1.2s',
    label: 'To generate 500 vector Code 128 labels (21 A4 pages)',
  },
  {
    value: '0',
    label: 'Oversells across 40 parallel checkout requests',
  },
] as const;

const TECH_STACK = [
  'Java 21',
  'Spring Boot 3.5',
  'PostgreSQL 16',
  'Flyway',
  'Spring Security JWT',
  'PDFBox & ZXing',
  'React 19',
  'TypeScript',
  'Tailwind CSS',
] as const;

function TakaarLogoMark() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 32 32"
      className="h-7 w-7 shrink-0"
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="7" fill="#0F766E" />
      <path d="M8.5 8.5H23.5V11.75H17.75V20.5H14.25V11.75H8.5V8.5Z" fill="#FFFFFF" />
      <rect x="8.5" y="23" width="2" height="2.5" rx="0.5" fill="#CCFBF1" />
      <rect x="12" y="23" width="3.5" height="2.5" rx="0.5" fill="#CCFBF1" />
      <rect x="17" y="23" width="2" height="2.5" rx="0.5" fill="#CCFBF1" />
      <rect x="20.5" y="23" width="3" height="2.5" rx="0.5" fill="#CCFBF1" />
    </svg>
  );
}

export function LandingPage() {
  useDocumentTitle('Takaar — Warehouse Stock Accounting & Opname');
  const { isAuthenticated } = useAuth();
  const swaggerUrl = `${getApiBaseUrl()}/swagger-ui.html`;

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <header className="sticky top-0 z-30 border-b border-stone-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <TakaarLogoMark />
            <span className="text-base font-semibold tracking-tight text-stone-900">Takaar</span>
          </Link>

          <nav aria-label="Landing navigation" className="hidden items-center gap-6 md:flex">
            <a href="#workflow" className="text-sm font-medium text-stone-600 hover:text-stone-900">
              Workflow
            </a>
            <a
              href="#capabilities"
              className="text-sm font-medium text-stone-600 hover:text-stone-900"
            >
              Capabilities
            </a>
            <a
              href="#engineering"
              className="text-sm font-medium text-stone-600 hover:text-stone-900"
            >
              Engineering
            </a>
            <a
              href={swaggerUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-sm font-medium text-stone-600 hover:text-stone-900"
            >
              <span>API</span>
              <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            </a>
          </nav>

          <div className="flex items-center gap-2">
            {isAuthenticated ? (
              <Link
                to="/app"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-md bg-teal-700 px-3.5 py-2 text-sm font-medium text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
              >
                <span>Open Workspace</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="inline-flex min-h-10 items-center rounded-md px-3 py-2 text-sm font-medium text-stone-700 hover:bg-stone-100 hover:text-stone-900"
                >
                  Sign In
                </Link>
                <Link
                  to="/login"
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-md bg-teal-700 px-3.5 py-2 text-sm font-medium text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                >
                  <span>Try Live Demo</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        <section className="border-b border-stone-200 bg-white">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
            <Reveal immediate className="mx-auto max-w-3xl text-center">
              <span className="inline-flex items-center rounded-full border border-stone-200 bg-stone-100 px-3 py-1 text-xs font-medium text-stone-700">
                Open-Source Warehouse Accounting
              </span>
              <h1 className="mt-5 text-4xl font-semibold tracking-tight text-stone-900 sm:text-5xl">
                Warehouse stock accounting you can actually trust.
              </h1>
              <p className="mt-5 text-lg text-stone-600">
                Zero overselling under concurrency, a database-enforced immutable ledger, guided
                physical stocktakes, and printable vector barcode labels.
              </p>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <Link
                  to={isAuthenticated ? '/app' : '/login'}
                  className="inline-flex min-h-11 items-center gap-2 rounded-md bg-teal-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                >
                  <span>{isAuthenticated ? 'Open Workspace' : 'Try Live Demo'}</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </Link>
                <a
                  href={swaggerUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 rounded-md border border-stone-300 bg-white px-5 py-2.5 text-sm font-medium text-stone-700 hover:bg-stone-50"
                >
                  <span>Explore API Docs</span>
                  <ExternalLink className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </a>
              </div>
            </Reveal>

            <Reveal immediate delay={0.12} className="mt-14">
              <div className="overflow-hidden rounded-xl border border-stone-200 bg-stone-50 shadow-xs">
                <div className="flex items-center justify-between border-b border-stone-200 bg-white px-4 py-2.5">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-stone-300" />
                    <span className="h-2.5 w-2.5 rounded-full bg-stone-300" />
                    <span className="h-2.5 w-2.5 rounded-full bg-stone-300" />
                  </div>
                  <span className="font-mono text-xs text-stone-500">takaar / app / items</span>
                  <span className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                    API Online
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4 p-5 lg:grid-cols-12">
                  <div className="space-y-2 rounded-lg border border-stone-200 bg-white p-4 lg:col-span-4">
                    <p className="text-xs font-semibold tracking-wide text-stone-500 uppercase">
                      Sample Ledger Movement
                    </p>
                    <p className="font-mono text-sm font-semibold text-stone-900">MKR-001</p>
                    <p className="text-xs text-stone-600">Permanent Marker Black</p>
                    <div className="rounded border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-800 tabular-nums">
                      Balance: 40 -&gt; <span className="font-semibold text-teal-800">35 pcs</span>
                    </div>
                    <p className="font-mono text-[11px] text-stone-500">
                      Idempotency-Key verified
                    </p>
                  </div>

                  <div className="overflow-hidden rounded-lg border border-stone-200 bg-white lg:col-span-8">
                    <div className="border-b border-stone-200 bg-stone-50 px-4 py-2.5 text-xs font-semibold text-stone-600">
                      Live Catalog Snapshot
                    </div>
                    <table className="min-w-full divide-y divide-stone-200 text-xs">
                      <thead className="bg-white text-stone-500">
                        <tr>
                          <th className="px-4 py-2 text-left font-medium">SKU</th>
                          <th className="px-4 py-2 text-left font-medium">Item</th>
                          <th className="px-4 py-2 text-right font-medium">Stock</th>
                          <th className="px-4 py-2 text-left font-medium">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-200">
                        <tr>
                          <td className="px-4 py-2.5 font-mono font-medium text-teal-800">
                            BOX-4030
                          </td>
                          <td className="px-4 py-2.5 text-stone-900">Corrugated Box 40x30x20</td>
                          <td className="px-4 py-2.5 text-right font-semibold tabular-nums">
                            120 pcs
                          </td>
                          <td className="px-4 py-2.5">
                            <span className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-medium text-emerald-800">
                              In Stock
                            </span>
                          </td>
                        </tr>
                        <tr>
                          <td className="px-4 py-2.5 font-mono font-medium text-teal-800">
                            TAPE-48MM
                          </td>
                          <td className="px-4 py-2.5 text-stone-900">Packing Tape 48mm Clear</td>
                          <td className="px-4 py-2.5 text-right font-semibold text-amber-700 tabular-nums">
                            8 roll
                          </td>
                          <td className="px-4 py-2.5">
                            <span className="rounded border border-amber-200 bg-amber-50 px-2 py-0.5 font-medium text-amber-800">
                              Low Stock
                            </span>
                          </td>
                        </tr>
                        <tr>
                          <td className="px-4 py-2.5 font-mono font-medium text-teal-800">
                            MKR-001
                          </td>
                          <td className="px-4 py-2.5 text-stone-900">Permanent Marker Black</td>
                          <td className="px-4 py-2.5 text-right font-semibold tabular-nums">
                            35 pcs
                          </td>
                          <td className="px-4 py-2.5">
                            <span className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-medium text-emerald-800">
                              In Stock
                            </span>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </Reveal>
          </div>
        </section>

        <section id="workflow" className="border-b border-stone-200 bg-stone-50 py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <Reveal className="max-w-2xl">
              <p className="text-xs font-semibold tracking-wide text-teal-700 uppercase">
                5-Step Warehouse Workflow
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl">
                Built around how warehouse teams actually operate.
              </h2>
            </Reveal>

            <RevealStagger className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {WORKFLOW_STEPS.map((item) => {
                const Icon = item.icon;
                return (
                  <RevealItem
                    key={item.step}
                    className="flex flex-col justify-between rounded-lg border border-stone-200 bg-white p-5"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-semibold text-teal-700">
                          {item.step}
                        </span>
                        <Icon
                          className="h-4 w-4 text-stone-500"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      </div>
                      <h3 className="mt-4 text-sm font-semibold text-stone-900">{item.title}</h3>
                      <p className="mt-2 text-xs leading-relaxed text-stone-600">
                        {item.description}
                      </p>
                    </div>
                  </RevealItem>
                );
              })}
            </RevealStagger>
          </div>
        </section>

        <section id="capabilities" className="border-b border-stone-200 bg-white py-16 sm:py-20">
          <div className="mx-auto max-w-6xl space-y-16 px-4 sm:px-6">
            <Reveal className="max-w-2xl">
              <p className="text-xs font-semibold tracking-wide text-teal-700 uppercase">
                Core Capabilities
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl">
                Data integrity enforced by the backend, made clear in the UI.
              </h2>
            </Reveal>

            <div className="space-y-12">
              {CAPABILITIES.map((feature, index) => {
                const Icon = feature.icon;
                const reversed = index % 2 === 1;
                return (
                  <Reveal
                    key={feature.title}
                    className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12"
                  >
                    <div className={`space-y-3 lg:col-span-6 ${reversed ? 'lg:order-2' : ''}`}>
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-teal-700 uppercase">
                        <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                        <span>{feature.eyebrow}</span>
                      </span>
                      <h3 className="text-xl font-semibold tracking-tight text-stone-900">
                        {feature.title}
                      </h3>
                      <p className="text-sm leading-relaxed text-stone-600">
                        {feature.description}
                      </p>
                      <ul className="space-y-1.5 pt-1 text-sm text-stone-700">
                        {feature.points.map((point) => (
                          <li key={point} className="flex items-start gap-2">
                            <span
                              aria-hidden="true"
                              className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-700"
                            />
                            <span>{point}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className={`lg:col-span-6 ${reversed ? 'lg:order-1' : ''}`}>
                      <div className="rounded-lg border border-stone-200 bg-stone-50 p-5">
                        <p className="font-mono text-xs font-semibold text-stone-700">
                          {feature.previewTitle}
                        </p>
                        <div className="mt-3 space-y-2 rounded-md border border-stone-200 bg-white p-4 font-mono text-xs text-stone-700">
                          {feature.previewLines.map((line) => (
                            <p key={line} className="tabular-nums">
                              {line}
                            </p>
                          ))}
                        </div>
                      </div>
                    </div>
                  </Reveal>
                );
              })}
            </div>
          </div>
        </section>

        <section id="engineering" className="border-b border-stone-200 bg-stone-50 py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <Reveal className="max-w-2xl">
              <p className="text-xs font-semibold tracking-wide text-teal-700 uppercase">
                Under the Hood
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl">
                Verified engineering, measured against real PostgreSQL.
              </h2>
            </Reveal>

            <RevealStagger className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {PROOF_STATS.map((stat) => (
                <RevealItem
                  key={stat.label}
                  className="rounded-lg border border-stone-200 bg-white p-5"
                >
                  <p className="text-3xl font-semibold tracking-tight text-teal-800 tabular-nums">
                    {stat.value}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-stone-600">{stat.label}</p>
                </RevealItem>
              ))}
            </RevealStagger>

            <Reveal delay={0.1} className="mt-8 flex flex-wrap items-center gap-2">
              {TECH_STACK.map((tech) => (
                <span
                  key={tech}
                  className="rounded-md border border-stone-200 bg-white px-3 py-1.5 font-mono text-xs font-medium text-stone-700"
                >
                  {tech}
                </span>
              ))}
            </Reveal>
          </div>
        </section>

        <section className="bg-white py-16 sm:py-20">
          <div className="mx-auto max-w-4xl px-4 sm:px-6">
            <Reveal className="rounded-xl border border-stone-200 bg-stone-50 p-8 text-center sm:p-12">
              <h2 className="text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl">
                Test every role in under 30 seconds
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-sm text-stone-600">
                Sign in with one click as Admin, Staff, or Viewer to inspect live stock movements,
                physical count previews, master data prefixes, and vector label PDFs.
              </p>
              <div className="mt-6 flex justify-center">
                <Link
                  to={isAuthenticated ? '/app' : '/login'}
                  className="inline-flex min-h-11 items-center gap-2 rounded-md bg-teal-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                >
                  <span>{isAuthenticated ? 'Open Workspace' : 'Try Live Demo'}</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </Link>
              </div>
            </Reveal>
          </div>
        </section>
      </main>

      <footer className="border-t border-stone-200 bg-stone-50">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-xs text-stone-600 sm:flex-row sm:px-6">
          <div className="flex items-center gap-2">
            <TakaarLogoMark />
            <span className="font-semibold text-stone-900">Takaar</span>
            <span className="text-stone-400">·</span>
            <span>Warehouse Stock Accounting &amp; Opname</span>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            <a
              href="https://github.com/Masbhii/takaar"
              target="_blank"
              rel="noreferrer"
              className="hover:text-stone-900 hover:underline"
            >
              Backend GitHub
            </a>
            <a
              href="https://github.com/Masbhii/takaar-web"
              target="_blank"
              rel="noreferrer"
              className="hover:text-stone-900 hover:underline"
            >
              Frontend GitHub
            </a>
            <a
              href={swaggerUrl}
              target="_blank"
              rel="noreferrer"
              className="hover:text-stone-900 hover:underline"
            >
              Swagger UI
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
