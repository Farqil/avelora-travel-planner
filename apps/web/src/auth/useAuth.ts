import { createContext, useContext } from 'react';
import type { User } from '../lib/types';

export interface AuthState {
  /** undefined = still checking the session on page load; null = logged out. */
  user: User | null | undefined;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  /** Replace the cached user after a profile change. */
  setUser: (user: User) => void;
}

export const AuthContext = createContext<AuthState | null>(null);

/** Access the logged-in user and the login/register/logout actions from any component. */
export function useAuth(): AuthState {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}
