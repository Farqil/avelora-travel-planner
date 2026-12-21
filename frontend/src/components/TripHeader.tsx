import {
  ArrowLeft,
  CalendarDays,
  CalendarRange,
  ClipboardList,
  HandCoins,
  LayoutDashboard,
  MapPin,
  Receipt,
  Users,
  Wallet,
} from 'lucide-react';
import { Link, NavLink } from 'react-router';
import { formatDateRange } from '../lib/format';
import type { TripDetail } from '../lib/types';
import { StatusBadge } from './StatusBadge';
import { TripCover } from './TripCover';

// the trip's sections, in the order a group plans: overview, itinerary, plan, money, people
const TABS = [
  { label: 'Overview', path: '', icon: LayoutDashboard },
  { label: 'Itinerary', path: '/itinerary', icon: CalendarRange },
  { label: 'Planning', path: '/planning', icon: ClipboardList },
  { label: 'Budget', path: '/budget', icon: Wallet },
  { label: 'Expenses', path: '/expenses', icon: Receipt },
  { label: 'Contributions', path: '/contributions', icon: HandCoins },
  { label: 'Members', path: '/members', icon: Users },
];

// back link, cover banner with key facts, and the section tabs of a trip
export function TripHeader({ trip }: { trip: TripDetail }) {
  const dates = formatDateRange(trip.startDate, trip.endDate);
  const travellers = trip.members.length;

  return (
    <>
      <Link className="back-link" to="/trips">
        <ArrowLeft size={16} aria-hidden="true" /> My trips
      </Link>

      <section className="trip-banner">
        <TripCover coverUrl={trip.coverUrl} label={trip.destination ?? trip.title} />
        <div className="trip-banner-text">
          <StatusBadge status={trip.status} />
          <h1>{trip.title}</h1>
          <div className="chips">
            <span className="chip">
              <MapPin size={15} aria-hidden="true" />
              {trip.destination ?? 'Destination not set'}
            </span>
            <span className="chip">
              <CalendarDays size={15} aria-hidden="true" />
              {dates ?? 'Dates not set'}
            </span>
            <span className="chip">
              <Users size={15} aria-hidden="true" />
              {travellers} {travellers === 1 ? 'traveller' : 'travellers'}
            </span>
          </div>
        </div>
      </section>

      <nav className="tabs" aria-label="Trip sections">
        {TABS.map(({ label, path, icon: Icon }) => (
          <NavLink key={label} to={`/trips/${trip.id}${path}`} end>
            <Icon size={16} strokeWidth={1.8} aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </>
  );
}
