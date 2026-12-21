import { ArrowRight, Luggage, Plus } from 'lucide-react';
import { Link } from 'react-router';
import { useAuth } from '../auth/useAuth';
import { Arches } from '../components/Arches';
import { ErrorAlert } from '../components/ErrorAlert';
import { TripCard } from '../components/TripCard';
import { daysUntil, STATUS_LABEL } from '../lib/format';
import { TRIP_STATUSES } from '../lib/types';
import type { Paginated, TripListItem, TripStats } from '../lib/types';
import { useApi } from '../lib/useApi';

// home (ar-06): greeting, trip counts per status and the next trips.
export function HomePage() {
  const { user } = useAuth();
  const stats = useApi<TripStats>('/trips/stats');
  const next = useApi<Paginated<TripListItem>>('/trips?sort=startDate&status=UPCOMING&limit=3');
  const recent = useApi<Paginated<TripListItem>>('/trips?sort=newest&limit=3');

  const firstName = user?.name.split(' ')[0] ?? '';
  const nextTrip = next.data?.data.find((trip) => trip.startDate && daysUntil(trip.startDate) >= 0);
  const showcase = next.data?.data.length ? next.data : recent.data;

  return (
    <div className="stack-lg">
      <section className="hero">
        <Arches />
        <div>
          <p className="eyebrow">{greeting()}</p>
          <h1>Hi, {firstName}</h1>
        </div>
        <p className="lede">
          {nextTrip
            ? `${nextTrip.title} starts in ${daysUntil(nextTrip.startDate!)} ${daysUntil(nextTrip.startDate!) === 1 ? 'day' : 'days'}.`
            : 'No upcoming trips yet.'}
        </p>
        <div className="row">
          <Link className="btn btn-light" to="/trips/new">
            <Plus size={18} aria-hidden="true" /> Plan a new trip
          </Link>
          <Link className="btn btn-outline-light" to="/trips">
            View all trips
          </Link>
        </div>
      </section>

      <section>
        <h3 style={{ marginBottom: 12 }}>Your trips</h3>
        <ErrorAlert error={stats.error} />
        <div className="stats">
          <Link className="stat" to="/trips">
            <span className="value">{stats.data?.total ?? '–'}</span>
            <span className="label">All trips</span>
          </Link>
          {TRIP_STATUSES.map((status) => (
            <Link key={status} className="stat" to={`/trips?status=${status}`}>
              <span className="value">{stats.data?.[status] ?? '–'}</span>
              <span className="label">{STATUS_LABEL[status]}</span>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <div className="page-header" style={{ marginBottom: 16 }}>
          <div>
                        <h2>{next.data?.data.length ? 'Upcoming' : 'Recent'}</h2>
          </div>
          <Link className="text-link" to="/trips">
            See all <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
        {showcase && showcase.data.length > 0 ? (
          <div className="trip-grid">
            {showcase.data.map((trip) => (
              <TripCard key={trip.id} trip={trip} />
            ))}
          </div>
        ) : (
          !recent.loading && (
            <div className="empty">
              <span className="empty-icon" aria-hidden="true">
                <Luggage size={26} />
              </span>
              <h3>No trips yet</h3>
              <p className="muted">Your first journey starts with a title. The rest can come later.</p>
              <Link className="btn" to="/trips/new">
                <Plus size={18} aria-hidden="true" /> Create a trip
              </Link>
            </div>
          )
        )}
      </section>

      {user && !user.avatarUrl && (
        <section className="card card-stone row">
          <div style={{ flex: 1, minWidth: 220 }}>
            <h3>Add a profile photo</h3>
            <p className="muted" style={{ marginTop: 4 }}>
              So the people you travel with know it's you.
            </p>
          </div>
          <Link className="btn btn-ghost" to="/profile">
            Go to profile
          </Link>
        </section>
      )}
    </div>
  );
}

// "good morning" etc. by the local hour
function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 11) return 'Good morning';
  if (hour < 15) return 'Good afternoon';
  if (hour < 19) return 'Good evening';
  return 'Good night';
}
