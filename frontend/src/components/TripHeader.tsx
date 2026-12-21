import { Link, NavLink } from 'react-router';
import { formatDateRange } from '../lib/format';
import type { TripDetail } from '../lib/types';
import { StatusBadge } from './StatusBadge';
import { TripCover } from './TripCover';

/** Trip workspace sections from the requirements. Those without a path come in later phases. */
const TABS = [
  { label: 'Overview', path: '' },
  { label: 'Itinerary' },
  { label: 'Planning', path: '/planning' },
  { label: 'Budget', path: '/budget' },
  { label: 'Expenses', path: '/expenses' },
  { label: 'Contributions', path: '/contributions' },
  { label: 'Members', path: '/members' },
];

/** Back link, cover banner and section tabs shared by every page of a trip. */
export function TripHeader({ trip }: { trip: TripDetail }) {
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
          tab.path !== undefined ? (
            <NavLink key={tab.label} to={`/trips/${trip.id}${tab.path}`} end>
              {tab.label}
            </NavLink>
          ) : (
            <span key={tab.label} title="Coming in a later phase">
              {tab.label}
            </span>
          ),
        )}
      </nav>
    </>
  );
}
