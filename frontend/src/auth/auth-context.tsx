import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '')

export interface UserProfile {
  id: string
  email: string
  displayName: string
  createdAt: string
}

interface AuthContextValue {
  user: UserProfile | null
  accessToken: string | null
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

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null)
  const [accessToken, setAccessToken] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    fetch(`${API_URL}/api/auth/refresh`, { method: 'POST', credentials: 'include' })
      .then(async (response) => {
        if (!response.ok) return null
        return response.json() as Promise<{ user: UserProfile; accessToken: string }>
      })
      .then((session) => {
        if (!active || !session) return
        setUser(session.user)
        setAccessToken(session.accessToken)
      })
      .catch(() => undefined)
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const request = async (path: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers)
    if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)
    if (init.body && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json')
    return fetch(`${API_URL}${path}`, { ...init, headers, credentials: 'include' })
  }

  const acceptSession = async (response: Response) => {
    if (!response.ok) throw await readError(response)
    const session = await response.json() as { user: UserProfile; accessToken: string }
    setUser(session.user)
    setAccessToken(session.accessToken)
  }

  const login = async (email: string, password: string) => {
    const response = await fetch(`${API_URL}/api/auth/login`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    })
    await acceptSession(response)
  }

  const register = async (email: string, password: string, displayName: string) => {
    const response = await fetch(`${API_URL}/api/auth/register`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, displayName }),
    })
    await acceptSession(response)
  }

  const logout = async () => {
    try { await request('/api/auth/logout', { method: 'POST' }) } finally {
      setUser(null)
      setAccessToken(null)
    }
  }

  const value = useMemo(() => ({ user, accessToken, loading, request, login, register, logout }), [user, accessToken, loading])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside AuthProvider.')
  return value
}
