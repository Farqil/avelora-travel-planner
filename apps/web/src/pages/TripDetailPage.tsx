import { useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { Link, NavLink, useNavigate, useParams } from 'react-router';
import { Avatar } from '../components/Avatar';
import { ErrorAlert } from '../components/ErrorAlert';
import { StatusBadge } from '../components/StatusBadge';
import { TripCover } from '../components/TripCover';
import { api } from '../lib/api';
import { daysUntil, formatDateRange, formatDuration, ROLE_LABEL, STATUS_LABEL } from '../lib/format';
import { TRIP_STATUSES } from '../lib/types';
import type { TripDetail, TripStatus } from '../lib/types';
import { useApi } from '../lib/useApi';
import { validateImage } from '../lib/validation';

/** Trip workspace sections from the requirements; later phases fill them in. */
const TABS = [
  { label: 'Overview', ready: true },
  { label: 'Itinerary' },
  { label: 'Budget' },
  { label: 'Expenses' },
  { label: 'Contributions' },
  { label: 'Members' },
];

/** Trip detail / workspace (AR-12). What you can do depends on your role. */
export function TripDetailPage() {
  const { tripId } = useParams();
  const { data: trip, error, setData } = useApi<TripDetail>(`/trips/${tripId}`);

  if (error) {
    return (
      <div className="stack">
        <Link className="back-link" to="/trips">
          ← Back to my trips
        </Link>
        <ErrorAlert error={error} />
      </div>
    );
  }
  if (!trip) return <p className="muted">Loading…</p>;

  const canEdit = trip.myRole !== 'VIEWER';
  const isOwner = trip.myRole === 'OWNER';

  return (
    <>
      <Link className="back-link" to="/trips">
        ← Back to my trips
      </Link>

      <section className="trip-banner">
        <TripCover coverUrl={trip.coverUrl} label={trip.destination ?? trip.title} />
        <div className="trip-banner-text">
          <StatusBadge status={trip.status} />
          <h1>{trip.title}</h1>
          <span style={{ opacity: 0.85 }}>
            {[trip.destination, formatDateRange(trip.startDate, trip.endDate)].filter(Boolean).join(' · ') ||
              'Destination and dates not set yet'}
          </span>
        </div>
      </section>

      <nav className="tabs" aria-label="Trip sections">
        {TABS.map((tab) =>
          tab.ready ? (
            <NavLink key={tab.label} to={`/trips/${trip.id}`} end>
              {tab.label}
            </NavLink>
          ) : (
            <span key={tab.label} title="Coming in a later phase">
              {tab.label}
            </span>
          ),
        )}
      </nav>

      <div className="workspace">
        <div className="stack">
          <section className="card">
            <div className="card-title">
              <h3>Journey</h3>
              {canEdit && (
                <Link className="btn btn-ghost btn-small" to={`/trips/${trip.id}/edit`}>
                  Edit trip
                </Link>
              )}
            </div>
            <div className="route">
              <div>
                <p className="eyebrow" style={{ justifyContent: 'center' }}>From</p>
                <span className="place">{trip.origin ?? '—'}</span>
              </div>
              <span className="line" aria-hidden="true">✦</span>
              <div>
                <p className="eyebrow" style={{ justifyContent: 'center' }}>To</p>
                <span className="place">{trip.destination ?? '—'}</span>
              </div>
            </div>
            <hr className="double-rule" style={{ margin: '22px 0' }} />
            <dl className="definition">
              <dt>Dates</dt>
              <dd>{formatDateRange(trip.startDate, trip.endDate) ?? 'Not set'}</dd>
              <dt>Duration</dt>
              <dd>{formatDuration(trip.startDate, trip.endDate) ?? '—'}</dd>
              {trip.startDate && daysUntil(trip.startDate) > 0 && (
                <>
                  <dt>Countdown</dt>
                  <dd>
                    {daysUntil(trip.startDate)} {daysUntil(trip.startDate) === 1 ? 'day' : 'days'} to go
                  </dd>
                </>
              )}
              <dt>Your role</dt>
              <dd>{ROLE_LABEL[trip.myRole]}</dd>
            </dl>
          </section>

          <section className="card card-open">
            <div className="card-title">
              <h3>About this trip</h3>
            </div>
            <p style={{ whiteSpace: 'pre-line' }}>
              {trip.description || <span className="muted">No description yet.</span>}
            </p>
          </section>

          {canEdit && <CoverCard trip={trip} onChange={setData} />}
          {isOwner && <DangerZone trip={trip} />}
        </div>

        <div className="stack">
          {canEdit && <StatusCard trip={trip} onChange={setData} />}

          <section className="card card-strong">
            <p className="eyebrow">Travellers</p>
            <h3 style={{ marginBottom: 8 }}>
              {trip.members.length} {trip.members.length === 1 ? 'person' : 'people'} on this trip
            </h3>
            <ul className="member-list">
              {trip.members.map((member) => (
                <li key={member.id} style={{ borderColor: 'rgb(230 229 223 / 0.15)' }}>
                  <Avatar name={member.displayName} url={member.user?.avatarUrl} size={34} />
                  <span className="who">
                    <strong style={{ color: 'var(--mist)' }}>{member.displayName}</strong>
                    <span className="muted">{member.isGuest ? 'Guest' : member.user?.email}</span>
                  </span>
                  <span className="badge badge-plain">{ROLE_LABEL[member.role]}</span>
                </li>
              ))}
            </ul>
            <p className="muted" style={{ marginTop: 12 }}>
              Inviting friends and adding guests arrives in the next phase.
            </p>
          </section>
        </div>
      </div>
    </>
  );
}

/** Quick status change for owners and editors (AR-11). */
function StatusCard({ trip, onChange }: { trip: TripDetail; onChange: (trip: TripDetail) => void }) {
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  async function setStatus(status: TripStatus) {
    setBusy(true);
    setError(null);
    try {
      onChange(await api<TripDetail>(`/trips/${trip.id}`, { method: 'PATCH', body: { status } }));
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card">
      <p className="eyebrow">Trip status</p>
      <ErrorAlert error={error} />
      <div className="stack" style={{ gap: 6, marginTop: 4 }}>
        {TRIP_STATUSES.map((status) => (
          <button
            key={status}
            type="button"
            className={`btn btn-small ${status === trip.status ? '' : 'btn-ghost'}`}
            style={{ justifyContent: 'space-between' }}
            disabled={busy}
            aria-pressed={status === trip.status}
            onClick={() => status !== trip.status && setStatus(status)}
          >
            {STATUS_LABEL[status]}
            {status === trip.status && <span aria-hidden="true">✓</span>}
          </button>
        ))}
      </div>
    </section>
  );
}

/** Cover photo upload for owners and editors: JPG/PNG/WEBP up to 5 MB. */
function CoverCard({ trip, onChange }: { trip: TripDetail; onChange: (trip: TripDetail) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<unknown>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const problem = validateImage(file, 5);
    setLocalError(problem);
    setError(null);
    if (problem) return;

    const form = new FormData();
    form.append('file', file);
    setBusy(true);
    try {
      onChange(await api<TripDetail>(`/trips/${trip.id}/cover`, { method: 'POST', form }));
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card card-stone row">
      <div style={{ flex: 1, minWidth: 220 }}>
        <h3>Cover photo</h3>
        <p className="muted" style={{ marginTop: 4 }}>
          JPG, PNG or WEBP, up to 5 MB.
        </p>
        {Boolean(localError || error) && (
          <div style={{ marginTop: 10 }}>
            {localError ? <div className="alert alert-error">{localError}</div> : <ErrorAlert error={error} />}
          </div>
        )}
      </div>
      <button className="btn btn-ghost" type="button" disabled={busy} onClick={() => input.current?.click()}>
        {busy ? 'Uploading…' : trip.coverUrl ? 'Change cover' : 'Upload cover'}
      </button>
      <input ref={input} type="file" accept=".jpg,.jpeg,.png,.webp" hidden onChange={handleFile} />
    </section>
  );
}

/** Deleting a trip (owner only, AR-10). The title must be typed to confirm. */
function DangerZone({ trip }: { trip: TripDetail }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  async function handleDelete() {
    setBusy(true);
    setError(null);
    try {
      await api(`/trips/${trip.id}`, { method: 'DELETE' });
      navigate('/trips', { replace: true });
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  }

  return (
    <section className="card card-open danger-zone stack">
      <div>
        <h3>Delete this trip</h3>
        <p className="muted" style={{ marginTop: 4 }}>
          Removes the trip and everything in it for every traveller. This cannot be undone.
        </p>
      </div>
      {!open ? (
        <div>
          <button className="btn btn-ghost" type="button" onClick={() => setOpen(true)}>
            Delete trip…
          </button>
        </div>
      ) : (
        <div className="stack" style={{ gap: 10 }}>
          <ErrorAlert error={error} />
          <label className="field">
            <span style={{ fontSize: '0.85rem' }}>
              Type <strong>{trip.title}</strong> to confirm
            </span>
            <input className="input" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </label>
          <div className="row">
            <button
              className="btn btn-danger"
              type="button"
              disabled={busy || confirm !== trip.title}
              onClick={handleDelete}
            >
              {busy ? 'Deleting…' : 'Delete permanently'}
            </button>
            <button className="btn btn-ghost" type="button" onClick={() => setOpen(false)}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
