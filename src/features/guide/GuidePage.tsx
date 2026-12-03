import { ArrowRight, BookOpen } from 'lucide-react';
import { Link } from 'react-router-dom';
import { COPY } from '../../copy/id';

const STEP_ROUTES = [
  '/app/items',
  '/app/movements',
  '/app/alerts',
  '/app/opname',
  '/app/labels',
] as const;

export function GuidePage() {
  const glossaryEntries = [
    { term: COPY.nav.items, desc: COPY.glossary.items },
    { term: COPY.nav.movements, desc: COPY.glossary.movements },
    { term: COPY.nav.lowStock, desc: COPY.glossary.lowStock },
    { term: COPY.nav.opname, desc: COPY.glossary.opname },
    { term: COPY.table.reorderLevel, desc: COPY.glossary.reorderLevel },
  ];

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-teal-50 text-teal-800">
            <BookOpen className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <p className="text-sm text-slate-700">{COPY.guide.intro}</p>
        </div>

        <ol className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2">
          {COPY.guide.steps.map((step, index) => {
            const target = STEP_ROUTES.at(index) ?? '/';
            return (
              <li
                key={step.title}
                className="flex flex-col justify-between rounded-md border border-slate-200 bg-slate-50/70 p-4"
              >
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">{step.title}</h2>
                  <p className="mt-1 text-sm text-slate-600">{step.body}</p>
                </div>
                <Link
                  to={target}
                  className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-teal-800 hover:underline"
                >
                  <span>Buka halaman</span>
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-semibold text-slate-900">{COPY.guide.glossaryTitle}</h2>
        <dl className="mt-4 divide-y divide-slate-200">
          {glossaryEntries.map((entry) => (
            <div key={entry.term} className="py-3 sm:grid sm:grid-cols-3 sm:gap-4">
              <dt className="text-sm font-medium text-slate-900">{entry.term}</dt>
              <dd className="mt-1 text-sm text-slate-600 sm:col-span-2 sm:mt-0">{entry.desc}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
