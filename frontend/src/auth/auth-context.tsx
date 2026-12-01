import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '')

export interface UserProfile {
  id: string
  email: string
  displayName: string
  createdAt: string
}

interface Session {
  user: UserProfile
  accessToken: string
}

interface AuthContextValue {
  user: UserProfile | null
  loading: boolean
  request: (path: string, init?: RequestInit) => Promise<Response>
  login: (email: string, password: string) => Promise<void>
  register: (email: string, password: string, displayName: string) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

async function readError(response: Response): Promise<Error> {
  const body = await response.json().catch(() => ({})) as { message?: string | string[] }
  const message = Array.isArray(body.message) ? body.message.join(' ') : body.message
  return new Error(message || `Request failed (${response.status}).`)
}

/**
 * The server rotates the refresh token on every refresh, so two refreshes sent at
 * the same time would invalidate each other. Concurrent callers (StrictMode's
 * double effect, several requests hitting 401 together) share one request.
 */
let refreshInFlight: Promise<Session | null> | null = null

function refreshSession(): Promise<Session | null> {
  refreshInFlight ??= fetch(`${API_URL}/api/auth/refresh`, { method: 'POST', credentials: 'include' })
    .then((response) => (response.ok ? response.json() as Promise<Session> : null))
    .catch(() => null)
    .finally(() => { refreshInFlight = null })
  return refreshInFlight
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)
  // Kept in a ref so `request` stays stable and always sends the newest token.
  const tokenRef = useRef<string | null>(null)

  const applySession = useCallback((session: Session | null) => {
    tokenRef.current = session?.accessToken ?? null
    setUser(session?.user ?? null)
  }, [])

  useEffect(() => {
    let active = true
    void refreshSession().then((session) => {
      if (!active) return
      applySession(session)
      setLoading(false)
    })
    return () => { active = false }
  }, [applySession])

  const request = useCallback(async (path: string, init: RequestInit = {}) => {
    const send = () => {
      const headers = new Headers(init.headers)
      if (tokenRef.current) headers.set('Authorization', `Bearer ${tokenRef.current}`)
      if (init.body && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json')
      return fetch(`${API_URL}${path}`, { ...init, headers, credentials: 'include' })
    }

    const response = await send()
    if (response.status !== 401 || path.startsWith('/api/auth/')) return response

    // The access token has expired: get a new one and retry once.
    const session = await refreshSession()
    if (!session) {
      applySession(null) // the refresh token is gone too, so show the sign-in screen
      return response
    }
    applySession(session)
    return send()
  }, [applySession])

  const authenticate = useCallback(async (path: string, body: Record<string, string>) => {
    const response = await fetch(`${API_URL}${path}`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (!response.ok) throw await readError(response)
    applySession(await response.json() as Session)
  }, [applySession])

  const login = useCallback(
    (email: string, password: string) => authenticate('/api/auth/login', { email, password }),
    [authenticate],
  )

  const register = useCallback(
    (email: string, password: string, displayName: string) =>
      authenticate('/api/auth/register', { email, password, displayName }),
    [authenticate],
  )

  const logout = useCallback(async () => {
    try {
      // Authenticated by the refresh cookie, so this works even with an expired access token.
      await fetch(`${API_URL}/api/auth/logout`, { method: 'POST', credentials: 'include' })
    } catch {
      // Still sign out locally if the API cannot be reached.
    } finally {
      applySession(null)
    }
  }, [applySession])

  const value = useMemo(
    () => ({ user, loading, request, login, register, logout }),
    [user, loading, request, login, register, logout],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside AuthProvider.')
  return value
}
