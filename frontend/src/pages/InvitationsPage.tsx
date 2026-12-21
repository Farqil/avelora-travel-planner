import { Mail } from 'lucide-react';
import { useNavigate } from 'react-router';
import { ErrorAlert } from '../components/ErrorAlert';
import { TripCover } from '../components/TripCover';
import { api } from '../lib/api';
import { formatDateRange, ROLE_LABEL } from '../lib/format';
import type { MyInvitation } from '../lib/types';
import { useAction } from '../lib/useAction';
import { useApi } from '../lib/useApi';

// invitations sent to my email (ar-13, ur-05). accepting opens the trip.
export function InvitationsPage() {
  const { data, error, reload } = useApi<MyInvitation[]>('/invitations');

  return (
    <>
      <header className="page-header">
        <div>
          <h1>Invitations</h1>
        </div>
      </header>

      <ErrorAlert error={error} />

      {data && data.length === 0 && (
        <div className="empty">
          <span className="empty-icon" aria-hidden="true">
              <Mail size={26} />
            </span>
          <h3>No invitations right now</h3>
          <p className="muted">When a friend invites your email to a trip, it shows up here.</p>
        </div>
      )}

      {data && data.length > 0 && (
        <div className="stack">
          {data.map((invitation) => (
            <InvitationCard key={invitation.id} invitation={invitation} onDeclined={reload} />
          ))}
        </div>
      )}
    </>
  );
}

// one invitation with accept and decline
function InvitationCard({ invitation, onDeclined }: { invitation: MyInvitation; onDeclined: () => void }) {
  const navigate = useNavigate();
  const action = useAction();
  const { trip } = invitation;
  const details = [trip.destination, formatDateRange(trip.startDate, trip.endDate)].filter(Boolean).join(' · ');

  // joins the trip and opens it
  async function accept() {
    const ok = await action.run(() => api(`/invitations/${invitation.id}/accept`, { method: 'POST' }), `Welcome to "${invitation.trip.title}"`);
    if (ok) navigate(`/trips/${invitation.tripId}`);
  }

  // says no; the card disappears
  async function decline() {
    const ok = await action.run(() => api(`/invitations/${invitation.id}/decline`, { method: 'POST' }), 'Invitation declined');
    if (ok) {
      onDeclined();
      // tells the menu counter to refresh
      window.dispatchEvent(new Event('invitations-changed'));
    }
  }

  return (
    <section className="card row" style={{ alignItems: 'stretch', gap: 20 }}>
      <div style={{ width: 160, flexShrink: 0 }}>
        <TripCover coverUrl={trip.coverUrl} label={trip.destination ?? trip.title} />
      </div>
      <div className="stack" style={{ flex: 1, minWidth: 240, gap: 8 }}>
        <h3>{trip.title}</h3>
        {details && <span className="muted">{details}</span>}
        <p>
          <strong>{invitation.invitedBy.name}</strong> invited you as <strong>{ROLE_LABEL[invitation.role]}</strong>.
        </p>
        {invitation.guestMember && (
          <p className="muted">
            You are on this trip as the guest “{invitation.guestMember.displayName}”. Accepting moves that history to
            your account.
          </p>
        )}
        <ErrorAlert error={action.error} />
        <div className="row" style={{ marginTop: 4 }}>
          <button className="btn" type="button" disabled={action.busy} onClick={accept}>
            Accept & open trip
          </button>
          <button className="btn btn-ghost" type="button" disabled={action.busy} onClick={decline}>
            Decline
          </button>
        </div>
      </div>
    </section>
  );
}
