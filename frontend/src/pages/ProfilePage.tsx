import { useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { useAuth } from '../auth/useAuth';
import { Avatar } from '../components/Avatar';
import { ErrorAlert } from '../components/ErrorAlert';
import { Field } from '../components/Field';
import { api } from '../lib/api';
import type { User } from '../lib/types';
import { validateAvatar, validateName, validatePhone } from '../lib/validation';
import { useToast } from '../lib/feedback';

// profile (ar-03): personal details, photo upload and the unique user id (ar-04).
export function ProfilePage() {
  const { user, setUser } = useAuth();
  if (!user) return null;

  return (
    <>
      <header className="page-header">
        <p className="eyebrow">Profile</p>
        <h1>Your account</h1>
        <hr className="rule" />
      </header>
      <div className="stack">
        <AvatarCard user={user} onChange={setUser} />
        <DetailsForm user={user} onChange={setUser} />
        <section className="card card-open">
          <h3>Account</h3>
          <dl className="definition" style={{ marginTop: 12 }}>
            <dt>Email</dt>
            <dd>{user.email}</dd>
            <dt>User ID</dt>
            <dd className="mono">{user.id}</dd>
            <dt>Member since</dt>
            <dd>{new Date(user.createdAt).toLocaleDateString('en-GB', { dateStyle: 'long' })}</dd>
          </dl>
        </section>
      </div>
    </>
  );
}

// shows the avatar and uploads a new one
function AvatarCard({ user, onChange }: { user: User; onChange: (user: User) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<unknown>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  // checks the picked image, then uploads it
  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = ''; // lets the same file be picked again after an error
    if (!file) return;

    setError(null);
    setLocalError(validateAvatar(file));
    if (validateAvatar(file)) return;

    const form = new FormData();
    form.append('file', file);
    setBusy(true);
    try {
      onChange(await api<User>('/users/me/avatar', { method: 'POST', form }));
      toast('Photo updated');
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card" style={{ display: 'flex', gap: 20, alignItems: 'center', flexWrap: 'wrap' }}>
      <Avatar name={user.name} url={user.avatarUrl} size={88} />
      <div className="stack" style={{ gap: 10, flex: 1, minWidth: 220 }}>
        <h3>Profile photo</h3>
        <p className="muted">JPG, PNG or WEBP, up to 2 MB.</p>
        {localError && <div className="alert alert-error">{localError}</div>}
        <ErrorAlert error={error} />
        <div>
          <button className="btn btn-ghost" type="button" disabled={busy} onClick={() => input.current?.click()}>
            {busy ? 'Uploading…' : user.avatarUrl ? 'Change photo' : 'Upload photo'}
          </button>
          <input ref={input} type="file" accept=".jpg,.jpeg,.png,.webp" hidden onChange={handleFile} />
        </div>
      </div>
    </section>
  );
}

// name, phone and home city
function DetailsForm({ user, onChange }: { user: User; onChange: (user: User) => void }) {
  const [form, setForm] = useState({
    name: user.name,
    phone: user.phone ?? '',
    homeCity: user.homeCity ?? '',
  });
  const [error, setError] = useState<unknown>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  const errors = { name: validateName(form.name), phone: validatePhone(form.phone) };

  // updates one form field
  function update(key: keyof typeof form) {
    return (e: ChangeEvent<HTMLInputElement>) => {
      setSaved(false);
      setForm({ ...form, [key]: e.target.value });
    };
  }

  // validates, then saves the profile
  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (errors.name || errors.phone) return;
    setBusy(true);
    setError(null);
    try {
      // empty optional fields are left out instead of being sent as "".
      const body: Record<string, string> = { name: form.name.trim() };
      if (form.phone) body.phone = form.phone;
      if (form.homeCity.trim()) body.homeCity = form.homeCity.trim();
      onChange(await api<User>('/users/me', { method: 'PATCH', body }));
      toast('Profile saved');
      setSaved(true);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card card-open stack" onSubmit={handleSubmit} noValidate>
      <h3>Personal details</h3>
      <ErrorAlert error={error} />
      {saved && <div className="alert">Profile saved.</div>}
      <div className="grid-2">
        <Field label="Full name" value={form.name} onChange={update('name')} error={errors.name} />
        <Field
          label="Phone"
          type="tel"
          placeholder="+62 812 3456 7890"
          value={form.phone}
          onChange={update('phone')}
          error={errors.phone}
        />
        <Field label="Home city" placeholder="Surabaya" value={form.homeCity} onChange={update('homeCity')} />
      </div>
      <div>
        <button className="btn" type="submit" disabled={busy}>
          {busy ? 'Saving…' : 'Save changes'}
        </button>
      </div>
    </form>
  );
}
