import { useEffect, useRef, useState } from 'react';
import { Luggage, Plus } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { ErrorAlert } from '../components/ErrorAlert';
import { Field, SelectField } from '../components/Field';
import { Pagination } from '../components/Pagination';
import { TripCard } from '../components/TripCard';
import { STATUS_LABEL } from '../lib/format';
import { TRIP_STATUSES } from '../lib/types';
import type { Paginated, TripListItem } from '../lib/types';
import { useApi } from '../lib/useApi';

const PAGE_SIZE = 9;

// my trips: search, filters, sort and pages, kept in the url
export function TripsPage() {
  const [params, setParams] = useSearchParams();
  const search = params.get('search') ?? '';
  const status = params.get('status') ?? '';
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';
  const sort = params.get('sort') ?? 'newest';
  const page = Number(params.get('page') ?? 1);

  // the search box updates the url 300 ms after the user stops typing, not on every key.
  const [searchInput, setSearchInput] = useState(search);
  const searchTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(searchTimer.current), []);

  // search text goes to the url after a short pause
  function handleSearchChange(value: string) {
    setSearchInput(value);
    window.clearTimeout(searchTimer.current);
    searchTimer.current = window.setTimeout(() => update({ search: value.trim() }), 300);
  }

  // changes some filters; any filter change goes back to page 1.
  function update(changes: Record<string, string>) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    if (!('page' in changes)) next.delete('page');
    setParams(next);
  }

  const query = new URLSearchParams({ sort, page: String(page), limit: String(PAGE_SIZE) });
  if (search) query.set('search', search);
  if (status) query.set('status', status);
  if (from) query.set('from', from);
  if (to) query.set('to', to);
  const { data, error, loading } = useApi<Paginated<TripListItem>>(`/trips?${query}`);

  const filtered = Boolean(search || status || from || to);

  return (
    <>
      <header className="page-header">
        <div>
          <p className="eyebrow">My trips</p>
          <h1>Every journey, in one place</h1>
        </div>
        <Link className="btn" to="/trips/new">
          <Plus size={18} aria-hidden="true" /> New trip
        </Link>
      </header>

      <div className="toolbar" role="search">
        <Field
          label="Search"
          type="search"
          placeholder="Title, destination or origin"
          value={searchInput}
          onChange={(e) => handleSearchChange(e.target.value)}
        />
        <SelectField
          label="Status"
          value={status}
          onChange={(e) => update({ status: e.target.value })}
          options={[{ value: '', label: 'All statuses' }, ...TRIP_STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] }))]}
        />
        <Field label="Starts from" type="date" value={from} onChange={(e) => update({ from: e.target.value })} />
        <Field label="Starts until" type="date" value={to} onChange={(e) => update({ to: e.target.value })} />
        <SelectField
          label="Sort by"
          value={sort}
          onChange={(e) => update({ sort: e.target.value === 'newest' ? '' : e.target.value })}
          options={[
            { value: 'newest', label: 'Newest first' },
            { value: 'startDate', label: 'Departure date' },
            { value: 'title', label: 'Title A–Z' },
          ]}
        />
      </div>

      <ErrorAlert error={error} />

      {data && data.data.length > 0 && (
        <div className="trip-grid" style={{ opacity: loading ? 0.6 : 1 }}>
          {data.data.map((trip) => (
            <TripCard key={trip.id} trip={trip} />
          ))}
        </div>
      )}

      {data && data.data.length === 0 && (
        <div className="empty">
          <span className="empty-icon" aria-hidden="true">
              <Luggage size={26} />
            </span>
          {filtered ? (
            <>
              <h3>No trips match these filters</h3>
              <button
                className="btn btn-ghost"
                onClick={() => {
                  window.clearTimeout(searchTimer.current);
                  setSearchInput('');
                  setParams(new URLSearchParams());
                }}
              >
                Clear filters
              </button>
            </>
          ) : (
            <>
              <h3>No trips yet</h3>
              <p className="muted">Create one and invite your travel companions.</p>
              <Link className="btn" to="/trips/new">
                Create a trip
              </Link>
            </>
          )}
        </div>
      )}

      {data && (
        <Pagination
          page={data.meta.page}
          totalPages={data.meta.totalPages}
          total={data.meta.total}
          onChange={(p) => update({ page: String(p) })}
        />
      )}
    </>
  );
}
