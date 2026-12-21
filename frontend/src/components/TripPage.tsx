import type { ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { useAuth } from '../auth/useAuth';
import type { TripDetail, TripMember } from '../lib/types';
import { useApi } from '../lib/useApi';
import { ErrorAlert } from './ErrorAlert';
import { TripHeader } from './TripHeader';

interface TripPageProps {
  /** Renders the page body once the trip is loaded. `me` is the logged-in user's membership. */
  children: (trip: TripDetail, me: TripMember, reloadTrip: () => void) => ReactNode;
}

/** Loads the trip from the URL, shows loading/error states and the trip header around a section page. */
export function TripPage({ children }: TripPageProps) {
  const { tripId } = useParams();
  const { user } = useAuth();
  const { data: trip, error, reload } = useApi<TripDetail>(`/trips/${tripId}`);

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
  const me = trip?.members.find((m) => m.userId === user?.id);
  if (!trip || !me) return <p className="muted">Loading…</p>;

  return (
    <>
      <TripHeader trip={trip} />
      {children(trip, me, reload)}
    </>
  );
}
