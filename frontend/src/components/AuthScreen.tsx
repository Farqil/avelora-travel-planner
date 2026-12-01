import { useState, type FormEvent } from 'react'
import { useAuth } from '../auth/auth-context'

export default function AuthScreen() {
  const { login, register } = useAuth()
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      if (mode === 'register') await register(email, password, displayName)
      else await login(email, password)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="auth-main">
      <header>
        <h1>Avelora</h1>
        <p>Beyond Every Destination.</p>
      </header>
      <section className="auth-card">
        <h2>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h2>
        <p className="hint">{mode === 'login' ? 'Sign in to continue planning.' : 'Your trips will be saved to your account.'}</p>
        <form onSubmit={submit}>
          {mode === 'register' && (
            <label>Display name
              <input required minLength={2} maxLength={80} autoComplete="name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
            </label>
          )}
          <label>Email
            <input required type="email" maxLength={254} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label>Password
            <input required type="password" minLength={mode === 'register' ? 10 : 1} maxLength={128} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} />
            {mode === 'register' && <span className="hint">Use at least 10 characters.</span>}
          </label>
          {error && <p className="err" role="alert">{error}</p>}
          <div className="row">
            <button disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}</button>
            <button type="button" className="sec" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError('') }}>
              {mode === 'login' ? 'Create account' : 'I already have an account'}
            </button>
          </div>
        </form>
      </section>
    </main>
  )
}
