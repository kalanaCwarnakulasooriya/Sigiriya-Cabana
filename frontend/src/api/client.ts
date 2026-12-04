import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import type { ApiErrorPayload } from '@/types';

export const ADMIN_TOKEN_STORAGE_KEY = 'sigiriya_cabana_admin_token';
export const AUTH_EXPIRED_EVENT = 'sigiriya:auth-expired';

const rawApiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
export const API_BASE_URL = rawApiUrl.replace(/\/+$/, '');
export const API_ORIGIN = API_BASE_URL.replace(/\/api$/, '');

export const getAdminToken = (): string | null => {
  try {
    return window.localStorage.getItem(ADMIN_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
};

export const setAdminToken = (token: string): void => {
  try {
    window.localStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, token);
  } catch {
    // Ignore storage errors in restricted browsing contexts
  }
};

export const clearAdminToken = (): void => {
  try {
    window.localStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
};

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
  headers: {
    'Content-Type': 'application/json',
  },
});

// Automatically attach JWT Bearer token when available
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = getAdminToken();
    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Handle expired admin sessions cleanly
apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiErrorPayload>) => {
    if (error.response?.status === 401 && getAdminToken()) {
      clearAdminToken();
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

export default apiClient;
