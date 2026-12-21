import { ArrowRight, CircleCheck, Compass, Luggage, Plane, Plus, Sparkles, Sunrise } from 'lucide-react';
import { Link } from 'react-router';
import { useAuth } from '../auth/useAuth';
import { Arches } from '../components/Arches';
import { ErrorAlert } from '../components/ErrorAlert';
import { TripCard } from '../components/TripCard';
import { daysUntil, STATUS_LABEL } from '../lib/format';
import { TRIP_STATUSES } from '../lib/types';
import type { Paginated, TripListItem, TripStats } from '../lib/types';
import { useApi } from '../lib/useApi';

// an icon per trip status for the stat cards
const STATUS_ICON = { DRAFT: Sparkles, PLANNING: Compass, UPCOMING: Plane, ONGOING: Sunrise, COMPLETED: CircleCheck };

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
          <h1>Hello, {firstName}.</h1>
        </div>
        <p className="lede">
          {nextTrip
            ? `${nextTrip.title} starts in ${daysUntil(nextTrip.startDate!)} ${daysUntil(nextTrip.startDate!) === 1 ? 'day' : 'days'}.`
            : 'Where to next? Start a trip and invite your travel companions.'}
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
        <p className="eyebrow">At a glance</p>
        <ErrorAlert error={stats.error} />
        <div className="stats">
          <Link className="stat" to="/trips">
            <span className="stat-icon" aria-hidden="true">
              <Luggage size={18} />
            </span>
            <span className="value">{stats.data?.total ?? '–'}</span>
            <span className="label">All trips</span>
          </Link>
          {TRIP_STATUSES.map((status) => {
            const Icon = STATUS_ICON[status];
            return (
              <Link key={status} className="stat" to={`/trips?status=${status}`}>
                <span className="stat-icon" aria-hidden="true">
                  <Icon size={18} />
                </span>
                <span className="value">{stats.data?.[status] ?? '–'}</span>
                <span className="label">{STATUS_LABEL[status]}</span>
              </Link>
            );
          })}
        </div>
      </section>

      <section>
        <div className="page-header" style={{ marginBottom: 16 }}>
          <div>
            <p className="eyebrow">{next.data?.data.length ? 'Coming up' : 'Recently created'}</p>
            <h2>{next.data?.data.length ? 'Your next journeys' : 'Your trips'}</h2>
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
            <h3>Complete your profile</h3>
            <p className="muted" style={{ marginTop: 4 }}>
              Add a photo so fellow travellers recognise you.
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
