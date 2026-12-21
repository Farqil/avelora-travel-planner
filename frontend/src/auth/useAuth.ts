import { createContext, useContext } from 'react';
import type { User } from '../lib/types';

/** what useAuth() gives a component */
export interface AuthState {
  // undefined while checking the session, null when logged out
  user: User | null | undefined;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  // replaces the cached user after a profile change
  setUser: (user: User) => void;
}

export const AuthContext = createContext<AuthState | null>(null);

/** the logged-in user and the auth actions, from any component */
export function useAuth(): AuthState {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}
