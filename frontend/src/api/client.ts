import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import type { ApiErrorPayload } from '@/types';

export const AUTH_EXPIRED_EVENT = 'junglelife:auth-expired';

const rawApiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
export const API_BASE_URL = rawApiUrl.replace(/\/+$/, '');
export const API_ORIGIN = API_BASE_URL.replace(/\/api$/, '');

/**
 * Resolves relative `/uploads/...` paths returned by the backend into full URLs
 * while passing external URLs (e.g. Unsplash) and frontend `/images/...` assets through unchanged.
 */
export const resolveMediaUrl = (url: string): string => {
  if (!url) return '';
  if (
    /^https?:\/\//i.test(url) ||
    url.startsWith('data:') ||
    url.startsWith('/images/')
  ) {
    return url;
  }
  const normalizedPath = url.startsWith('/') ? url : `/${url}`;
  return `${API_ORIGIN}${normalizedPath}`;
};

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

const SKIP_REFRESH_PATHS = [
  '/auth/login',
  '/auth/first-login-password',
  '/auth/refresh',
  '/auth/logout',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/auth/challenge',
];

let activeRefreshPromise: Promise<boolean> | null = null;

const refreshAccessCookie = async (): Promise<boolean> => {
  if (!activeRefreshPromise) {
    activeRefreshPromise = axios
      .post(
        `${API_BASE_URL}/auth/refresh`,
        {},
        {
          withCredentials: true,
          timeout: 10000,
          headers: { 'Content-Type': 'application/json' },
        }
      )
      .then(() => true)
      .catch(() => false)
      .finally(() => {
        activeRefreshPromise = null;
      });
  }
  return activeRefreshPromise;
};

// Automatic 401 retry/refresh interceptor using HttpOnly refresh token cookie
apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiErrorPayload>) => {
    const originalConfig = error.config as RetryableRequestConfig | undefined;
    const status = error.response?.status;
    const requestUrl = originalConfig?.url || '';

    const shouldSkipRefresh = SKIP_REFRESH_PATHS.some((path) =>
      requestUrl.includes(path)
    );

    if (
      status === 401 &&
      originalConfig &&
      !originalConfig._retry &&
      !shouldSkipRefresh
    ) {
      originalConfig._retry = true;
      const refreshed = await refreshAccessCookie();
      if (refreshed) {
        return apiClient(originalConfig);
      }
      window.dispatchEvent(new CustomEvent(AUTH_EXPIRED_EVENT));
    }

    return Promise.reject(error);
  }
);

export const extractApiErrorMessage = (
  error: unknown,
  fallback = 'Something went wrong. Please try again.'
): string => {
  if (axios.isAxiosError<ApiErrorPayload>(error)) {
    return error.response?.data?.message || error.message || fallback;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
};

export const extractApiErrorDetails = <T = Record<string, unknown>>(
  error: unknown
): T | null => {
  if (axios.isAxiosError<ApiErrorPayload>(error)) {
    const details = error.response?.data?.details;
    if (details && typeof details === 'object') {
      return details as T;
    }
  }
  return null;
};

export default apiClient;
