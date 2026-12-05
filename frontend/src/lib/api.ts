import type { ApiErrorSource, ApiResponse } from '@/types';

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:5000/api').replace(
  /\/+$/,
  '',
);

export const TOKEN_STORAGE_KEY = 'chatterbox_access_token';

export const getStoredToken = (): string | null => {
  if (typeof window === 'undefined') {
    return null;
  }
  return window.localStorage.getItem(TOKEN_STORAGE_KEY);
};

export const setStoredToken = (token: string): void => {
  if (typeof window === 'undefined') {
    return;
  }
  window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
};

export const clearStoredToken = (): void => {
  if (typeof window === 'undefined') {
    return;
  }
  window.localStorage.removeItem(TOKEN_STORAGE_KEY);
};

export class ApiError extends Error {
  public readonly statusCode: number;
  public readonly errorSources?: ApiErrorSource[];

  constructor(statusCode: number, message: string, errorSources?: ApiErrorSource[]) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.errorSources = errorSources;
  }
}

export interface ApiFetchOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  token?: string | null;
}

const buildUrl = (endpoint: string): string => {
  const normalizedPath = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  return `${API_URL}${normalizedPath}`;
};

export async function apiFetch<T>(
  endpoint: string,
  options: ApiFetchOptions = {},
): Promise<T> {
  const { body, headers: customHeaders, token, ...rest } = options;

  const headers = new Headers(customHeaders);
  const authToken = token !== undefined ? token : getStoredToken();

  if (authToken) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }

  let serializedBody: BodyInit | undefined;
  if (body !== undefined) {
    if (
      typeof FormData !== 'undefined' &&
      (body instanceof FormData || body instanceof URLSearchParams || typeof body === 'string')
    ) {
      serializedBody = body;
    } else {
      if (!headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      serializedBody = JSON.stringify(body);
    }
  }

  const response = await fetch(buildUrl(endpoint), {
    ...rest,
    headers,
    body: serializedBody,
  });

  const contentType = response.headers.get('content-type') ?? '';
  const isJson = contentType.includes('application/json');
  const payload = isJson ? ((await response.json()) as ApiResponse<T>) : null;

  if (!response.ok || (payload && payload.success === false)) {
    throw new ApiError(
      response.status,
      payload?.message || response.statusText || 'Request failed',
      payload?.errorSources,
    );
  }

  if (payload && 'data' in payload) {
    return payload.data as T;
  }

  return payload as T;
}

export const api = {
  get: <T>(endpoint: string, options?: Omit<ApiFetchOptions, 'method' | 'body'>) =>
    apiFetch<T>(endpoint, { ...options, method: 'GET' }),

  post: <T>(
    endpoint: string,
    body?: unknown,
    options?: Omit<ApiFetchOptions, 'method' | 'body'>,
  ) => apiFetch<T>(endpoint, { ...options, method: 'POST', body }),

  patch: <T>(
    endpoint: string,
    body?: unknown,
    options?: Omit<ApiFetchOptions, 'method' | 'body'>,
  ) => apiFetch<T>(endpoint, { ...options, method: 'PATCH', body }),

  delete: <T>(endpoint: string, options?: Omit<ApiFetchOptions, 'method'>) =>
    apiFetch<T>(endpoint, { ...options, method: 'DELETE' }),
};

export default api;
