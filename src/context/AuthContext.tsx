import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { apiFetch, setAuthToken, setUnauthorizedHandler } from '../lib/apiClient';
import type { AuthUser } from '../types/sitescan';
import { useToast } from './ToastContext';

interface AuthContextValue {
  user: AuthUser | null;
  expiresAt: string | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: (reason?: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const expiryTimer = useRef<number | null>(null);
  const { pushToast } = useToast();

  const clearSession = useCallback(() => {
    if (expiryTimer.current) {
      window.clearTimeout(expiryTimer.current);
      expiryTimer.current = null;
    }
    setAuthToken(null);
    setUser(null);
    setExpiresAt(null);
  }, []);

  const logout = useCallback(
    async (reason?: string) => {
      try {
        await apiFetch('/api/auth/logout', { method: 'POST' }, { skipAuthRedirect: true });
      } catch {
        // ignore network errors during sign-out
      }
      clearSession();
      if (reason) {
        pushToast({ title: 'Signed out', description: reason, variant: 'warning' });
      } else {
        pushToast({ title: 'Signed out', description: 'Your session has ended.', variant: 'info' });
      }
    },
    [clearSession, pushToast],
  );

  useEffect(() => {
    setUnauthorizedHandler((msg) => {
      clearSession();
      pushToast({ title: 'Session expired', description: msg, variant: 'warning' });
    });
    return () => setUnauthorizedHandler(null);
  }, [clearSession, pushToast]);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await apiFetch<{ token: string; expiresAt: string; user: AuthUser }>(
        '/api/auth/login',
        {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        },
        { skipAuthRedirect: true },
      );
      setAuthToken(res.token);
      setUser(res.user);
      setExpiresAt(res.expiresAt);

      if (expiryTimer.current) window.clearTimeout(expiryTimer.current);
      const msUntilExpiry = new Date(res.expiresAt).getTime() - Date.now();
      if (msUntilExpiry > 0) {
        expiryTimer.current = window.setTimeout(() => {
          clearSession();
          pushToast({
            title: 'Session expired',
            description: 'Your security token expired. Please sign in again.',
            variant: 'warning',
          });
        }, msUntilExpiry);
      }
      pushToast({
        title: `Welcome, ${res.user.name}`,
        description: `Signed in as ${res.user.role === 'admin' ? 'Administrator' : 'Coordinator'}`,
        variant: 'success',
      });
    },
    [clearSession, pushToast],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        expiresAt,
        isAuthenticated: Boolean(user),
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
