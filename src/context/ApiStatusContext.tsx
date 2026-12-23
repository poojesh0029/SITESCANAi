import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { HealthResponse } from '../types/sitescan';

interface ApiStatusValue {
  online: boolean;
  checking: boolean;
  health: HealthResponse | null;
  lastCheckedAt: string | null;
  refresh: () => Promise<void>;
}

const ApiStatusContext = createContext<ApiStatusValue | null>(null);

export function ApiStatusProvider({ children }: { children: ReactNode }) {
  const [online, setOnline] = useState(true);
  const [checking, setChecking] = useState(true);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setChecking(true);
    try {
      const res = await fetch('/api/health', { cache: 'no-store' });
      if (!res.ok) throw new Error('Health check failed');
      const data = (await res.json()) as HealthResponse;
      setHealth(data);
      setOnline(data.status === 'ok');
      setLastCheckedAt(new Date().toISOString());
    } catch {
      setOnline(false);
      setHealth(null);
      setLastCheckedAt(new Date().toISOString());
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const id = window.setInterval(() => {
      void refresh();
    }, 30000);
    return () => window.clearInterval(id);
  }, [refresh]);

  return (
    <ApiStatusContext.Provider value={{ online, checking, health, lastCheckedAt, refresh }}>
      {children}
    </ApiStatusContext.Provider>
  );
}

export function useApiStatus(): ApiStatusValue {
  const ctx = useContext(ApiStatusContext);
  if (!ctx) throw new Error('useApiStatus must be used within ApiStatusProvider');
  return ctx;
}
