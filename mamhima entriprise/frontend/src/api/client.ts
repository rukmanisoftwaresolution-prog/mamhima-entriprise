import axios, { isAxiosError } from 'axios';
import { clearSession, getToken } from './session';

export const api = axios.create({ baseURL: '/api' });

const PUBLIC_PATHS = ['/auth/login', '/auth/forgot-password'];

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.set('Authorization', `Bearer ${token}`);
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (!isAxiosError(error) || !error.response) return Promise.reject(error);

    // Error bodies of blob requests arrive as Blob; decode them so the {message, fieldErrors} helper works.
    if (error.response.data instanceof Blob) {
      try {
        error.response.data = JSON.parse(await error.response.data.text());
      } catch {
        error.response.data = {};
      }
    }

    const url = error.config?.url ?? '';
    if (error.response.status === 401 && !PUBLIC_PATHS.some((p) => url.startsWith(p))) {
      clearSession();
      if (!window.location.pathname.startsWith('/login')) {
        window.location.assign('/login?expired=1');
      }
    }
    return Promise.reject(error);
  },
);

export async function fetchBlob(url: string, params?: Record<string, unknown>): Promise<Blob> {
  const response = await api.get<Blob>(url, { params, responseType: 'blob' });
  return response.data;
}
