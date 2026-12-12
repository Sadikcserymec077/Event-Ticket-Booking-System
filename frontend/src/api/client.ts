import axios from 'axios';
import type { ApiErrorResponse } from '../types';

export const TOKEN_STORAGE_KEY = 'token';

const baseURL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api';

/**
 * Shared Axios instance configured for the backend REST API.
 */
export const apiClient = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Automatically attach the stored JWT Bearer token to every outgoing request
// so protected endpoints receive credentials without per-call boilerplate.
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers = config.headers ?? {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

/**
 * Extracts a human-readable error message from Axios/backend error responses,
 * falling back cleanly for unexpected network failures.
 */
export function extractErrorMessage(
  error: unknown,
  fallback = 'Something went wrong. Please try again.'
): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as Partial<ApiErrorResponse> | undefined;
    if (data?.message && typeof data.message === 'string') {
      return data.message;
    }
    if (error.message) {
      return error.message;
    }
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
}
