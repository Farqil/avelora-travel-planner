import { useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '../auth/useAuth';
import { ErrorAlert } from '../components/ErrorAlert';
import { Field } from '../components/Field';
import { validateEmail, validateName, validatePassword } from '../lib/validation';

/** sign-up form with live validation */
export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  const errors = {
    name: validateName(form.name),
    email: validateEmail(form.email),
    password: validatePassword(form.password),
    confirm: form.confirm === form.password ? null : 'Passwords do not match',
  };
  // a field error, shown only after the field was touched or the form submitted
  const shown = (key: keyof typeof errors) => (touched ? errors[key] : null);

  // updates one form field
  function update(key: keyof typeof form) {
    return (e: ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: e.target.value });
  }

  // validates everything, then creates the account
  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (Object.values(errors).some(Boolean)) return;

    setBusy(true);
    setError(null);
    try {
      await register(form.name.trim(), form.email.trim(), form.password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit} noValidate>
      <div>
        <p className="eyebrow">Start planning</p>
        <h1>Create your account</h1>
      </div>
      <ErrorAlert error={error} />
      <Field label="Full name" autoComplete="name" value={form.name} onChange={update('name')} error={shown('name')} />
      <Field
        label="Email"
        type="email"
        autoComplete="email"
        value={form.email}
        onChange={update('email')}
        error={shown('email')}
      />
      <Field
        label="Password"
        type="password"
        autoComplete="new-password"
        value={form.password}
        onChange={update('password')}
        error={shown('password')}
        hint="At least 8 characters, with upper-case, lower-case and a digit"
      />
      <Field
        label="Confirm password"
        type="password"
        autoComplete="new-password"
        value={form.confirm}
        onChange={update('confirm')}
        error={shown('confirm')}
      />
      <button className="btn btn-block" type="submit" disabled={busy}>
        {busy ? 'Creating account…' : 'Create account'}
      </button>
      <p className="muted">
        Already have an account? <Link to="/login">Log in</Link>
      </p>
    </form>
  );
}
