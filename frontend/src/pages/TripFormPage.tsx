import { useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ErrorAlert } from '../components/ErrorAlert';
import { Field, SelectField, TextAreaField } from '../components/Field';
import { PlaceInput } from '../components/PlaceInput';
import { api } from '../lib/api';
import { formatDuration, STATUS_LABEL } from '../lib/format';
import { TRIP_STATUSES } from '../lib/types';
import type { TripDetail, TripStatus } from '../lib/types';
import { useApi } from '../lib/useApi';
import { Loading } from '../components/Loading';
import { useToast } from '../lib/feedback';

interface TripForm {
  title: string;
  description: string;
  origin: string;
  destination: string;
  startDate: string;
  endDate: string;
  status: TripStatus;
}

const EMPTY: TripForm = {
  title: '',
  description: '',
  origin: '',
  destination: '',
  startDate: '',
  endDate: '',
  status: 'DRAFT',
};

// /trips/new and /trips/:tripid/edit share this page (ar-08, ar-09, ar-19 to ar-21).
export function TripFormPage() {
  const { tripId } = useParams();
  const existing = useApi<TripDetail>(tripId ? `/trips/${tripId}` : null);

  if (tripId && !existing.data) {
    return existing.error ? <ErrorAlert error={existing.error} /> : <Loading />;
  }
  return <TripFormInner trip={existing.data} />;
}

// the create/edit form, filled from the trip when editing
function TripFormInner({ trip }: { trip?: TripDetail }) {
  const navigate = useNavigate();
  const [form, setForm] = useState<TripForm>(
    trip
      ? {
          title: trip.title,
          description: trip.description ?? '',
          origin: trip.origin ?? '',
          destination: trip.destination ?? '',
          startDate: trip.startDate ?? '',
          endDate: trip.endDate ?? '',
          status: trip.status,
        }
      : EMPTY,
  );
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  const errors = {
    title: form.title.trim().length < 3 ? 'At least 3 characters' : null,
    endDate:
      form.startDate && form.endDate && form.endDate < form.startDate
        ? 'Return date must be on or after the departure date'
        : null,
  };
  const duration = errors.endDate ? null : formatDuration(form.startDate || null, form.endDate || null);

  // updates one form field
  function update(key: keyof TripForm) {
    return (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setForm({ ...form, [key]: e.target.value });
  }

  // checks the dates, then creates or updates the trip
  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (errors.title || errors.endDate) return;

    // empty optional fields: left out when creating, sent as null when editing (to clear them).
    const blank = trip ? null : undefined;
    const body = {
      title: form.title.trim(),
      description: form.description.trim() || blank,
      origin: form.origin.trim() || blank,
      destination: form.destination.trim() || blank,
      startDate: form.startDate || blank,
      endDate: form.endDate || blank,
      status: form.status,
    };

    setBusy(true);
    setError(null);
    try {
      const saved = trip
        ? await api<TripDetail>(`/trips/${trip.id}`, { method: 'PATCH', body })
        : await api<TripDetail>('/trips', { method: 'POST', body });
      toast(trip ? 'Trip updated' : 'Trip created');
      navigate(`/trips/${saved.id}`);
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  }

  return (
    <>
      <Link className="back-link" to={trip ? `/trips/${trip.id}` : '/trips'}>
        ← {trip ? 'Back to trip' : 'Back to my trips'}
      </Link>
      <header className="page-header">
        <div>
          <p className="eyebrow">{trip ? 'Edit trip' : 'New trip'}</p>
          <h1>{trip ? trip.title : 'Where are you going?'}</h1>
          {!trip && (
            <p className="lede" style={{ marginTop: 10 }}>
              Only the title is required. Destination and dates can wait until the plan takes shape.
            </p>
          )}
        </div>
      </header>

      <form className="stack" onSubmit={handleSubmit} noValidate>
        <ErrorAlert error={error} />

        <section className="card">
          <div className="card-title">
            <h3>The essentials</h3>
            <span className="muted">01</span>
          </div>
          <div className="form-grid">
            <div className="full">
              <Field
                label="Trip title"
                placeholder="Year-end escape to Bali"
                value={form.title}
                onChange={update('title')}
                error={touched ? errors.title : null}
                maxLength={120}
              />
            </div>
            <div className="full">
              <TextAreaField
                label="Description"
                placeholder="What is this trip about?"
                value={form.description}
                onChange={update('description')}
                maxLength={2000}
              />
            </div>
            <SelectField
              label="Status"
              value={form.status}
              onChange={update('status')}
              options={TRIP_STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] }))}
            />
          </div>
        </section>

        <section className="card card-open">
          <div className="card-title">
            <h3>Route & dates</h3>
            <span className="muted">02</span>
          </div>
          <div className="form-grid">
            <PlaceInput
              label="Departing from"
              placeholder="Search a city: Surabaya"
              value={form.origin}
              onChange={(origin) => setForm({ ...form, origin })}
              maxLength={120}
            />
            <PlaceInput
              label="Destination (city or country)"
              placeholder="Search a city or country: Bali"
              value={form.destination}
              onChange={(destination) => setForm({ ...form, destination })}
              maxLength={120}
              countries
            />
            <Field label="Departure date" type="date" value={form.startDate} onChange={update('startDate')} />
            <Field
              label="Return date"
              type="date"
              min={form.startDate || undefined}
              value={form.endDate}
              onChange={update('endDate')}
              error={errors.endDate}
              hint={duration ?? undefined}
            />
          </div>
        </section>

        <div className="row">
          <button className="btn" type="submit" disabled={busy}>
            {busy ? 'Saving…' : trip ? 'Save changes' : 'Create trip'}
          </button>
          <Link className="btn btn-ghost" to={trip ? `/trips/${trip.id}` : '/trips'}>
            Cancel
          </Link>
        </div>
      </form>
    </>
  );
}
