import type { OpnameConflict, ProblemDetail, ProblemFieldError } from './types';

export interface ApiAuthHooks {
  getToken: () => string | null;
  onUnauthorized: () => void;
}

let authHooks: ApiAuthHooks = {
  getToken: () => null,
  onUnauthorized: () => {},
};

export function configureApiAuth(hooks: ApiAuthHooks): void {
  authHooks = hooks;
}

export function getApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_BASE_URL;
  const base = configured && configured.trim().length > 0 ? configured.trim() : 'http://localhost:8080';
  return base.replace(/\/+$/, '');
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string | undefined;
  readonly title: string;
  readonly detail: string;
  readonly errors: ProblemFieldError[];
  readonly available: number | undefined;
  readonly requested: number | undefined;
  readonly maxAllowed: number | undefined;
  readonly conflicts: OpnameConflict[];
  readonly problem: ProblemDetail;

  constructor(problem: ProblemDetail) {
    const message = problem.detail ?? problem.title;
    super(message);
    this.name = 'ApiError';
    this.status = problem.status;
    this.code = problem.code;
    this.title = problem.title;
    this.detail = message;
    this.errors = problem.errors ?? [];
    this.available = problem.available;
    this.requested = problem.requested;
    this.maxAllowed = problem.maxAllowed;
    this.conflicts = problem.conflicts ?? [];
    this.problem = problem;
  }
}

export type QueryValue = string | number | boolean | undefined | null;

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  query?: Record<string, QueryValue>;
  body?: unknown;
  headers?: Record<string, string>;
  idempotencyKey?: string;
  authenticated?: boolean;
  signal?: AbortSignal;
}

export interface ApiResponse<T> {
  data: T;
  status: number;
  headers: Headers;
  idempotencyReplayed: boolean;
}

function buildUrl(path: string, query?: Record<string, QueryValue>): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = new URL(`${getApiBaseUrl()}${normalizedPath}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function parseFieldErrors(value: unknown): ProblemFieldError[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const parsed: ProblemFieldError[] = [];
  for (const entry of value) {
    if (
      isRecord(entry) &&
      typeof entry.field === 'string' &&
      typeof entry.message === 'string'
    ) {
      parsed.push({ field: entry.field, message: entry.message });
    }
  }
  return parsed;
}

function parseConflicts(value: unknown): OpnameConflict[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const parsed: OpnameConflict[] = [];
  for (const entry of value) {
    if (
      isRecord(entry) &&
      typeof entry.itemId === 'number' &&
      typeof entry.variance === 'number' &&
      typeof entry.available === 'number'
    ) {
      parsed.push({
        itemId: entry.itemId,
        variance: entry.variance,
        available: entry.available,
      });
    }
  }
  return parsed;
}

async function parseProblemDetail(response: Response): Promise<ProblemDetail> {
  const fallbackTitle = response.statusText || 'Request failed';
  try {
    const raw: unknown = await response.json();
    if (!isRecord(raw)) {
      return { title: fallbackTitle, status: response.status };
    }
    return {
      type: typeof raw.type === 'string' ? raw.type : undefined,
      title: typeof raw.title === 'string' ? raw.title : fallbackTitle,
      status: typeof raw.status === 'number' ? raw.status : response.status,
      detail: typeof raw.detail === 'string' ? raw.detail : undefined,
      code: typeof raw.code === 'string' ? raw.code : undefined,
      errors: parseFieldErrors(raw.errors),
      available: typeof raw.available === 'number' ? raw.available : undefined,
      requested: typeof raw.requested === 'number' ? raw.requested : undefined,
      maxAllowed: typeof raw.maxAllowed === 'number' ? raw.maxAllowed : undefined,
      conflicts: parseConflicts(raw.conflicts),
    };
  } catch {
    return {
      title: fallbackTitle,
      status: response.status,
    };
  }
}

function buildHeaders(options: ApiRequestOptions, accept: string): Headers {
  const headers = new Headers(options.headers);
  headers.set('Accept', accept);

  if (options.body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }
  if (options.idempotencyKey) {
    headers.set('Idempotency-Key', options.idempotencyKey);
  }
  if (options.authenticated !== false) {
    const token = authHooks.getToken();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }
  return headers;
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<ApiResponse<T>> {
  const url = buildUrl(path, options.query);
  const headers = buildHeaders(options, 'application/json, application/problem+json');

  const response = await fetch(url, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    signal: options.signal,
  });

  if (!response.ok) {
    const problem = await parseProblemDetail(response);
    if (response.status === 401 && options.authenticated !== false) {
      authHooks.onUnauthorized();
    }
    throw new ApiError(problem);
  }

  const data = (response.status === 204 ? undefined : await response.json()) as T;
  const replayedHeader = response.headers.get('Idempotency-Replayed');

  return {
    data,
    status: response.status,
    headers: response.headers,
    idempotencyReplayed: replayedHeader?.toLowerCase() === 'true',
  };
}

export async function apiRequestBlob(
  path: string,
  options: ApiRequestOptions = {},
  accept = 'application/pdf, application/problem+json',
): Promise<ApiResponse<Blob>> {
  const url = buildUrl(path, options.query);
  const headers = buildHeaders(options, accept);

  const response = await fetch(url, {
    method: options.method ?? 'GET',
    headers,
    signal: options.signal,
  });

  if (!response.ok) {
    const problem = await parseProblemDetail(response);
    if (response.status === 401 && options.authenticated !== false) {
      authHooks.onUnauthorized();
    }
    throw new ApiError(problem);
  }

  const blob = await response.blob();
  return {
    data: blob,
    status: response.status,
    headers: response.headers,
    idempotencyReplayed: false,
  };
}
