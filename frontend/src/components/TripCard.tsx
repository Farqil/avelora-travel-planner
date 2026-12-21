import { Link } from 'react-router';
import { cityOf, formatDateRange, ROLE_LABEL } from '../lib/format';
import type { TripListItem } from '../lib/types';
import { StatusBadge } from './StatusBadge';
import { TripCover } from './TripCover';

/** a trip in the grid: cover, status, dates and members */
export function TripCard({ trip }: { trip: TripListItem }) {
  const dates = formatDateRange(trip.startDate, trip.endDate);
  // both ends: city names only ("Surabaya → Lombok"); one end: shown in full
  const route =
    trip.origin && trip.destination
      ? `${cityOf(trip.origin)} → ${cityOf(trip.destination)}`
      : (trip.origin ?? trip.destination ?? '');

  return (
    <Link className="trip-card" to={`/trips/${trip.id}`}>
      <TripCover coverUrl={trip.coverUrl} label={trip.destination ?? trip.title}>
        <StatusBadge status={trip.status} />
      </TripCover>
      <div className="trip-card-body">
        <span className="trip-card-title">{trip.title}</span>
        <div className="trip-card-meta">
          <span>{route || <span className="muted">No destination yet</span>}</span>
          <span className="muted">{dates ?? 'Dates not set'}</span>
        </div>
      </div>
      <div className="trip-card-foot">
        <span>{ROLE_LABEL[trip.myRole]}</span>
        <span className="muted">
          {trip.memberCount} {trip.memberCount === 1 ? 'traveller' : 'travellers'}
        </span>
      </div>
    </Link>
  );
}
