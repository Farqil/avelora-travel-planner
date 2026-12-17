import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { api, refreshSession, setAccessToken, setSessionExpiredHandler } from '../lib/api';
import type { AuthResponse, User } from '../lib/types';
import { AuthContext } from './useAuth';

/**
 * Restores the session once per page load. Kept outside the component so React StrictMode's
 * double effect in development can't send two refresh requests.
 */
let initialSession: Promise<AuthResponse | null> | null = null;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null | undefined>(undefined);

  useEffect(() => {
    initialSession ??= refreshSession();
    void initialSession.then((session) => setUser(session?.user ?? null));
    setSessionExpiredHandler(() => setUser(null));
  }, []);

  const handleAuth = useCallback((data: AuthResponse) => {
    setAccessToken(data.accessToken);
    setUser(data.user);
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      handleAuth(await api<AuthResponse>('/auth/login', { method: 'POST', body: { email, password } }));
    },
    [handleAuth],
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      handleAuth(
        await api<AuthResponse>('/auth/register', { method: 'POST', body: { name, email, password } }),
      );
    },
    [handleAuth],
  );

  const logout = useCallback(async () => {
    try {
      await api<void>('/auth/logout', { method: 'POST' });
    } finally {
      setAccessToken(null);
      setUser(null);
    }
  }, []);

  const value = useMemo(
    () => ({ user, login, register, logout, setUser }),
    [user, login, register, logout],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
