import type { CurrentUser } from '../types/api';

const TOKEN_KEY = 'gst.token';
const USER_KEY = 'gst.user';
const EXPIRES_KEY = 'gst.expiresAt';

export const getToken = (): string | null => sessionStorage.getItem(TOKEN_KEY);

export function getStoredUser(): CurrentUser | null {
  const raw = sessionStorage.getItem(USER_KEY);
  if (!raw || !getToken()) return null;
  const expiresAt = sessionStorage.getItem(EXPIRES_KEY);
  if (expiresAt && new Date(expiresAt).getTime() <= Date.now()) {
    clearSession();
    return null;
  }
  try {
    return JSON.parse(raw) as CurrentUser;
  } catch {
    return null;
  }
}

export function saveSession(token: string, user: CurrentUser, expiresAt: string): void {
  sessionStorage.setItem(TOKEN_KEY, token);
  sessionStorage.setItem(USER_KEY, JSON.stringify(user));
  sessionStorage.setItem(EXPIRES_KEY, expiresAt);
}

export function clearSession(): void {
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(USER_KEY);
  sessionStorage.removeItem(EXPIRES_KEY);
}
