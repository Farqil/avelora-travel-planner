import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useAuth } from '../auth/useAuth';
import { ErrorAlert } from '../components/ErrorAlert';
import { Field } from '../components/Field';
import { validateEmail } from '../lib/validation';

/** email and password login; goes back to the page that sent the user here */
export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  const emailError = touched ? validateEmail(email) : null;
  const passwordError = touched && !password ? 'Password is required' : null;

  // checks the form, then logs in
  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (validateEmail(email) || !password) return;

    setBusy(true);
    setError(null);
    try {
      await login(email, password);
      // go back to the page that sent us here, if any.
      const from = (location.state as { from?: string } | null)?.from ?? '/';
      navigate(from, { replace: true });
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit} noValidate>
      <div>
        <p className="eyebrow">Welcome back</p>
        <h1>Log in</h1>
      </div>
      <ErrorAlert error={error} />
      <Field
        label="Email"
        type="email"
        autoComplete="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        error={emailError}
      />
      <Field
        label="Password"
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        error={passwordError}
      />
      <button className="btn btn-block" type="submit" disabled={busy}>
        {busy ? 'Logging in…' : 'Log in'}
      </button>
      <p className="muted">
        New to Avelora? <Link to="/register">Create an account</Link>
      </p>
    </form>
  );
}
