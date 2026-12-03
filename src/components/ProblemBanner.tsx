import { AlertCircle } from 'lucide-react';
import { ApiError } from '../api/client';
import { COPY } from '../copy/id';

interface ProblemBannerProps {
  error: unknown;
  className?: string;
}

export function ProblemBanner({ error, className = '' }: ProblemBannerProps) {
  if (!error) return null;

  const isApiError = error instanceof ApiError;
  const code = isApiError ? error.code : undefined;
  const mapped = code ? COPY.errors.byCode[code] : undefined;

  const title = mapped
    ? mapped.title
    : isApiError
      ? COPY.errors.unexpectedTitle
      : COPY.errors.unexpectedTitle;

  const detail = mapped
    ? mapped.detail
    : isApiError
      ? error.detail || COPY.errors.unexpectedDetail
      : error instanceof Error && error.message
        ? error.message
        : COPY.errors.unexpectedDetail;

  const fieldErrors = isApiError ? error.errors : [];

  return (
    <div
      role="alert"
      data-error-code={code ?? ''}
      className={`rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-900 ${className}`}
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle
          className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <p className="font-medium text-rose-900">{title}</p>
          {detail && detail !== title ? <p className="mt-1 text-rose-800">{detail}</p> : null}
          {fieldErrors.length > 0 ? (
            <ul className="mt-2 list-disc space-y-0.5 pl-4 text-xs text-rose-800">
              {fieldErrors.map((err) => (
                <li key={`${err.field}-${err.message}`}>
                  <span className="font-mono font-medium">{err.field}</span>: {err.message}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
    </div>
  );
}
