import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { login as loginRequest, logout as logoutRequest } from '../api/auth';
import { clearSession, getStoredUser, saveSession } from '../api/session';
import type { CurrentUser, Role } from '../types/api';

interface AuthValue {
  user: CurrentUser | null;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  /** Clears local state only (used after a password change, where the server already revoked the tokens). */
  endSession: () => void;
  hasRole: (...roles: Role[]) => boolean;
  isAdmin: boolean;
  /** ADMIN or ACCOUNTANT: may create/edit customers, products, invoices and payments. */
  canWrite: boolean;
}

const AuthContext = createContext<AuthValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<CurrentUser | null>(getStoredUser);

  const endSession = useCallback(() => {
    clearSession();
    queryClient.clear();
    setUser(null);
  }, [queryClient]);

  const login = useCallback(
    async (username: string, password: string) => {
      const res = await loginRequest(username, password);
      const current: CurrentUser = { username: res.username, fullName: res.fullName, role: res.role };
      queryClient.clear();
      saveSession(res.token, current, res.expiresAt);
      setUser(current);
    },
    [queryClient],
  );

  const logout = useCallback(async () => {
    try {
      await logoutRequest();
    } catch {
      // The session is discarded locally regardless of the server response.
    } finally {
      endSession();
    }
  }, [endSession]);

  const value = useMemo<AuthValue>(() => {
    const role = user?.role;
    return {
      user,
      login,
      logout,
      endSession,
      hasRole: (...roles: Role[]) => !!role && roles.includes(role),
      isAdmin: role === 'ADMIN',
      canWrite: role === 'ADMIN' || role === 'ACCOUNTANT',
    };
  }, [user, login, logout, endSession]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
