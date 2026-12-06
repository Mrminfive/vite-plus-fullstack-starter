import { ApiErrorSchema, type ApiError } from '@repo/contracts/errors';
import { parseClientEnv } from '@repo/env/client';

const clientEnv = parseClientEnv(import.meta.env);

export class HttpClientError extends Error {
  readonly status: number;
  readonly apiError?: ApiError;

  constructor(status: number, message: string, apiError?: ApiError) {
    super(message);
    this.name = 'HttpClientError';
    this.status = status;
    this.apiError = apiError;
  }
}

function buildUrl(path: string, params?: Record<string, string | undefined>): string {
  const base = clientEnv.VITE_API_BASE_URL.replace(/\/$/, '');
  const query = new URLSearchParams();
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== '') {
        query.set(key, value);
      }
    }
  }
  const qs = query.toString();
  return `${base}${path}${qs ? `?${qs}` : ''}`;
}

async function request<T>(
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  path: string,
  options?: {
    params?: Record<string, string | undefined>;
    body?: unknown;
    signal?: AbortSignal;
  },
): Promise<T> {
  const response = await fetch(buildUrl(path, options?.params), {
    method,
    headers: options?.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
    signal: options?.signal,
  });

  if (!response.ok) {
    let parsedError: ApiError | undefined;
    try {
      const raw: unknown = await response.json();
      const result = ApiErrorSchema.safeParse(raw);
      if (result.success) {
        parsedError = result.data;
      }
    } catch {
      // Non-JSON error body; fall back to HTTP status text
    }
    throw new HttpClientError(
      response.status,
      parsedError?.message ?? `HTTP ${response.status} ${response.statusText}`,
      parsedError,
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export const httpClient = {
  get: <T>(
    path: string,
    opts?: { params?: Record<string, string | undefined>; signal?: AbortSignal },
  ) => request<T>('GET', path, opts),
  post: <T>(path: string, body: unknown, opts?: { signal?: AbortSignal }) =>
    request<T>('POST', path, { body, signal: opts?.signal }),
  patch: <T>(path: string, body: unknown, opts?: { signal?: AbortSignal }) =>
    request<T>('PATCH', path, { body, signal: opts?.signal }),
  delete: (path: string, opts?: { signal?: AbortSignal }) =>
    request<void>('DELETE', path, { signal: opts?.signal }),
};
