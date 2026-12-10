import axios, { AxiosError, type AxiosRequestConfig, type InternalAxiosRequestConfig } from 'axios';
import { currentLang, t } from '@/i18n';
import { useAuthStore } from '@/stores/auth.store';
import type { ApiErrorBody, AuthResponse } from './types';

export const http = axios.create({
  baseURL: '/api',
  withCredentials: true,
  timeout: 30_000,
});

http.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  // The API answers (errors, exported files) in the interface language.
  config.headers['X-Lang'] = currentLang();
  return config;
});

let refreshing: Promise<string | null> | null = null;

/**
 * Exchanges the httpOnly refresh cookie for a new access token. Concurrent
 * callers share one in-flight request.
 */
export function refreshSession(): Promise<string | null> {
  refreshing ??= axios
    .post<AuthResponse>('/api/auth/refresh', null, { withCredentials: true, timeout: 15_000 })
    .then(({ data }) => {
      useAuthStore.getState().setSession(data.accessToken, data.user);
      return data.accessToken;
    })
    .catch((error: unknown) => {
      if (isAxiosError(error) && error.response && error.response.status < 500) {
        useAuthStore.getState().clear();
      }
      return null;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

const AUTH_ENDPOINTS = ['/auth/login', '/auth/refresh', '/auth/logout'];

interface RetriableConfig extends InternalAxiosRequestConfig {
  _retried?: boolean;
}

http.interceptors.response.use(
  (response) => {
    // Nest serialises a `null` result as an EMPTY BODY, not as JSON `null`
    // (`isNil(body)` → `res.send()`), and axios hands that back as `''`. The
    // empty string passes both `=== undefined` and `=== null`, so a page that
    // correctly handles "nothing here yet" rendered anyway and crashed on the
    // first field it read. Normalised once, here, so every `| null` endpoint
    // really delivers null — guarding per page would leave the next one open.
    if (response.data === '') response.data = null;
    return response;
  },
  async (error: AxiosError<ApiErrorBody>) => {
    const config = error.config as RetriableConfig | undefined;
    const isAuthCall = AUTH_ENDPOINTS.some((path) => config?.url?.startsWith(path));
    if (error.response?.status === 401 && config && !config._retried && !isAuthCall) {
      config._retried = true;
      const token = await refreshSession();
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
        return http(config);
      }
    }
    return Promise.reject(error);
  },
);

export function isAxiosError(error: unknown): error is AxiosError<ApiErrorBody> {
  return axios.isAxiosError(error);
}

/** Human readable message for any error thrown by the API layer. */
export function getErrorMessage(
  error: unknown,
  fallback = t('Не удалось выполнить действие'),
): string {
  if (isAxiosError(error)) {
    if (error.code === 'ECONNABORTED') return t('Сервер не ответил вовремя. Повторите попытку');
    if (!error.response) return t('Нет соединения с сервером. Проверьте сеть');
    const message = error.response.data?.message;
    if (typeof message === 'string' && message.trim()) return message;
    if (error.response.status === 403) return t('Недостаточно прав для этого действия');
    if (error.response.status >= 500) return t('Ошибка сервера. Повторите попытку позже');
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

export function getErrorCode(error: unknown): string | undefined {
  return isAxiosError(error) ? error.response?.data?.code : undefined;
}

/** Drops undefined / empty-string params so URLs stay clean. */
export function cleanParams<T extends object>(params: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) => value !== undefined && value !== null && value !== '',
    ),
  ) as Partial<T>;
}

export async function get<T>(
  url: string,
  params?: object,
  config?: AxiosRequestConfig,
): Promise<T> {
  const { data } = await http.get<T>(url, {
    ...config,
    params: params ? cleanParams(params) : undefined,
  });
  return data;
}

export async function post<T>(
  url: string,
  body?: unknown,
  config?: AxiosRequestConfig,
): Promise<T> {
  const { data } = await http.post<T>(url, body, config);
  return data;
}

export async function patch<T>(url: string, body?: unknown): Promise<T> {
  const { data } = await http.patch<T>(url, body);
  return data;
}

export async function put<T>(url: string, body?: unknown): Promise<T> {
  const { data } = await http.put<T>(url, body);
  return data;
}

export async function del<T = void>(url: string): Promise<T> {
  const { data } = await http.delete<T>(url);
  return data;
}

/** Downloads a binary file (Excel export) and saves it with the server-given name. */
export async function download(url: string, params: object, fallbackName: string): Promise<void> {
  let response;
  try {
    response = await http.get<Blob>(url, {
      params: cleanParams(params),
      responseType: 'blob',
      timeout: 120_000,
    });
  } catch (error) {
    // Error bodies arrive as Blob when responseType is 'blob'.
    if (isAxiosError(error) && error.response?.data instanceof Blob) {
      try {
        const body = JSON.parse(await error.response.data.text()) as ApiErrorBody;
        error.response.data = body as never;
      } catch {
        /* keep the original error */
      }
    }
    throw error;
  }
  const disposition = String(response.headers['content-disposition'] ?? '');
  const match = /filename="?([^";]+)"?/i.exec(disposition);
  const name = match?.[1] ?? fallbackName;
  const href = URL.createObjectURL(response.data);
  const link = document.createElement('a');
  link.href = href;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}
