import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { api, refreshSession, setAccessToken, setSessionExpiredHandler } from '../lib/api';
import { clearApiCache } from '../lib/useApi';
import type { AuthResponse, User } from '../lib/types';
import { AuthContext } from './useAuth';

// the page load's session restore, outside react so strict mode can't refresh twice
let initialSession: Promise<AuthResponse | null> | null = null;

/** holds the logged-in user and the login, register and logout actions */
export function AuthProvider({ children }: { children: ReactNode }) {
  // undefined while checking, null when logged out
  const [user, setUser] = useState<User | null | undefined>(undefined);

  // restore the session from the refresh cookie once, on page load
  useEffect(() => {
    initialSession ??= refreshSession();
    void initialSession.then((session) => setUser(session?.user ?? null));
    setSessionExpiredHandler(() => {
      clearApiCache();
      setUser(null);
    });
  }, []);

  // keeps the access token in memory and the user in state
  const handleAuth = useCallback((data: AuthResponse) => {
    clearApiCache();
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
      handleAuth(await api<AuthResponse>('/auth/register', { method: 'POST', body: { name, email, password } }));
    },
    [handleAuth],
  );

  // logs out on the server, and locally even if the server can't be reached
  const logout = useCallback(async () => {
    try {
      await api<void>('/auth/logout', { method: 'POST' });
    } finally {
      clearApiCache();
      setAccessToken(null);
      setUser(null);
    }
  }, []);

  // memoized so consumers only re-render when something really changed
  const value = useMemo(() => ({ user, login, register, logout, setUser }), [user, login, register, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
