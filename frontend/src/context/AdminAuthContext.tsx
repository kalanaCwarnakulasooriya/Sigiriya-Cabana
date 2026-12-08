import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { AUTH_EXPIRED_EVENT } from '@/api/client';
import {
  adminLogin,
  adminLogout,
  fetchCurrentAdmin,
  type LoginPayload,
} from '@/api/adminEndpoints';
import type { AdminUser } from '@/types';

export type LoginOutcome =
  | { requiresPasswordChange: false }
  | { requiresPasswordChange: true; username: string; fullName?: string };

interface AdminAuthContextValue {
  admin: AdminUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (payload: LoginPayload) => Promise<LoginOutcome>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
  clearSession: () => void;
}

const AdminAuthContext = createContext<AdminAuthContextValue | undefined>(
  undefined
);

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const verifySession = useCallback(async () => {
    try {
      const currentAdmin = await fetchCurrentAdmin();
      setAdmin(currentAdmin);
    } catch {
      setAdmin(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void verifySession();
  }, [verifySession]);

  // React immediately when HttpOnly session + refresh token expire
  useEffect(() => {
    const handleAuthExpired = () => {
      setAdmin(null);
    };
    window.addEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);
    return () => {
      window.removeEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);
    };
  }, []);

  const login = useCallback(
    async (payload: LoginPayload): Promise<LoginOutcome> => {
      const result = await adminLogin(payload);
      if (result.requiresPasswordChange) {
        setAdmin(null);
        return {
          requiresPasswordChange: true,
          username: result.username,
          fullName: result.fullName,
        };
      }
      setAdmin(result.admin);
      return { requiresPasswordChange: false };
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await adminLogout();
    } catch {
      // Even if network fails, clear client auth state cleanly
    } finally {
      setAdmin(null);
    }
  }, []);

  const clearSession = useCallback(() => {
    setAdmin(null);
  }, []);

  const value = useMemo<AdminAuthContextValue>(
    () => ({
      admin,
      isAuthenticated: Boolean(admin),
      isLoading,
      login,
      logout,
      refreshSession: verifySession,
      clearSession,
    }),
    [admin, isLoading, login, logout, verifySession, clearSession]
  );

  return (
    <AdminAuthContext.Provider value={value}>
      {children}
    </AdminAuthContext.Provider>
  );
}

export const useAdminAuth = (): AdminAuthContextValue => {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error('useAdminAuth must be used within an AdminAuthProvider.');
  }
  return ctx;
};
