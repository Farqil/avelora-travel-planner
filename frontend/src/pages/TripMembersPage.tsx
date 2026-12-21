import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useAuth } from '../auth/useAuth';
import { Avatar } from '../components/Avatar';
import { ErrorAlert } from '../components/ErrorAlert';
import { Field, SelectField } from '../components/Field';
import { TripHeader } from '../components/TripHeader';
import { api } from '../lib/api';
import { ROLE_LABEL } from '../lib/format';
import type { TripDetail, TripInvitation, TripMember, TripRole } from '../lib/types';
import { useConfirm } from '../lib/feedback';
import { useAction } from '../lib/useAction';
import { useApi } from '../lib/useApi';
import { Loading } from '../components/Loading';

const ROLE_OPTIONS = [
  { value: 'EDITOR', label: 'Editor — can edit the plan and invite' },
  { value: 'VIEWER', label: 'Viewer — can only look' },
];

// members tab: travellers, invitations and guests
export function TripMembersPage() {
  const { tripId } = useParams();
  const { data: trip, error, reload } = useApi<TripDetail>(`/trips/${tripId}`);
  const canEdit = trip !== undefined && trip.myRole !== 'VIEWER';
  const invitations = useApi<TripInvitation[]>(canEdit ? `/trips/${tripId}/invitations` : null);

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
  if (!trip) return <Loading />;

  // a guest can be claimed by one open invitation at a time.
  const invitedGuestIds = new Set(invitations.data?.map((i) => i.guestMemberId));
  const claimableGuests = trip.members.filter((m) => m.isGuest && !invitedGuestIds.has(m.id));

  return (
    <>
      <TripHeader trip={trip} />

      <div className="workspace">
        <div className="stack">
          <MembersCard trip={trip} onChange={reload} onGuestRemoved={invitations.reload} />
          {canEdit && invitations.data && invitations.data.length > 0 && (
            <PendingInvitationsCard tripId={trip.id} invitations={invitations.data} onChange={invitations.reload} />
          )}
        </div>

        <div className="stack">
          {canEdit ? (
            <>
              <InviteCard tripId={trip.id} guests={claimableGuests} onInvited={invitations.reload} />
              <AddGuestCard tripId={trip.id} onAdded={reload} />
            </>
          ) : (
            <section className="card card-open">
              <p className="muted">Only the owner and editors can invite people or add guests.</p>
            </section>
          )}
          <RolesCard />
        </div>
      </div>
    </>
  );
}

// everyone on the trip, with the actions the current user may take on each person.
function MembersCard({
  trip,
  onChange,
  onGuestRemoved,
}: {
  trip: TripDetail;
  onChange: () => void;
  onGuestRemoved: () => void;
}) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const action = useAction();
  const confirm = useConfirm();
  const isOwner = trip.myRole === 'OWNER';

  // owner gives another role
  async function changeRole(member: TripMember, role: TripRole) {
    const ok = await action.run(() =>
      api(`/trips/${trip.id}/members/${member.id}`, { method: 'PATCH', body: { role } }),
      `${member.displayName} is now ${role.toLowerCase()}`,
    );
    if (ok) onChange();
  }

  // removes a member, or leaves the trip
  async function remove(member: TripMember) {
    const leaving = member.userId === user?.id;
    const sure = await confirm({
      title: leaving ? `Leave "${trip.title}"?` : `Remove ${member.displayName}?`,
      message: leaving ? 'You will need a new invitation to come back.' : 'They lose access to this trip.',
      confirmLabel: leaving ? 'Leave trip' : 'Remove',
      danger: true,
    });
    if (!sure) return;

    const ok = await action.run(() => api(`/trips/${trip.id}/members/${member.id}`, { method: 'DELETE' }), leaving ? 'You left the trip' : `${member.displayName} removed`);
    if (!ok) return;
    if (leaving) {
      navigate('/trips', { replace: true });
    } else {
      onChange();
      if (member.isGuest) onGuestRemoved(); // their open invitation is gone too
    }
  }

  // mirrors the api's rules in membersservice.remove.
  function canRemove(member: TripMember): boolean {
    if (member.role === 'OWNER') return false;
    if (member.userId === user?.id) return true; // leave
    return isOwner || (trip.myRole === 'EDITOR' && member.isGuest);
  }

  return (
    <section className="card">
      <div className="card-title">
        <h3>
          {trip.members.length} {trip.members.length === 1 ? 'traveller' : 'travellers'}
        </h3>
      </div>
      <ErrorAlert error={action.error} />
      <ul className="member-list">
        {trip.members.map((member) => {
          const isMe = member.userId === user?.id;
          return (
            <li key={member.id}>
              <Avatar name={member.displayName} url={member.user?.avatarUrl} size={38} />
              <span className="who">
                <strong>
                  {member.displayName}
                  {isMe && <span className="muted"> (you)</span>}
                </strong>
                <span className="muted">{member.isGuest ? 'Guest · no account yet' : member.user?.email}</span>
              </span>

              {isOwner && !member.isGuest && member.role !== 'OWNER' ? (
                <select
                  className="input"
                  style={{ width: 'auto', minHeight: 34 }}
                  aria-label={`Role of ${member.displayName}`}
                  value={member.role}
                  disabled={action.busy}
                  onChange={(e) => changeRole(member, e.target.value as TripRole)}
                >
                  <option value="EDITOR">Editor</option>
                  <option value="VIEWER">Viewer</option>
                </select>
              ) : (
                !member.isGuest && <span className="badge badge-plain">{ROLE_LABEL[member.role]}</span>
              )}

              {canRemove(member) && (
                <button
                  type="button"
                  className="btn btn-ghost btn-small"
                  disabled={action.busy}
                  onClick={() => remove(member)}
                >
                  {isMe ? 'Leave' : 'Remove'}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// invite by email, optionally claiming a guest (ar-13, ar-52)
function InviteCard({
  tripId,
  guests,
  onInvited,
}: {
  tripId: string;
  guests: TripMember[];
  onInvited: () => void;
}) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<TripRole>('EDITOR');
  const [guestMemberId, setGuestMemberId] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const action = useAction();

  // sends the form
  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSentTo(null);
    const ok = await action.run(() =>
      api(`/trips/${tripId}/invitations`, {
        method: 'POST',
        body: { email, role, ...(guestMemberId && { guestMemberId }) },
      }),
      'Invitation sent',
    );
    if (ok) {
      setSentTo(email.trim());
      setEmail('');
      setGuestMemberId('');
      onInvited();
    }
  }

  return (
    <section className="card">
      <p className="eyebrow">Invite</p>
      <h3 style={{ marginBottom: 4 }}>Plan it together</h3>
      <p className="muted" style={{ marginBottom: 14 }}>
        They get an email and accept from their Invitations page. No account yet? They sign up with the same email.
      </p>
      <form className="stack" style={{ gap: 12 }} onSubmit={handleSubmit}>
        <ErrorAlert error={action.error} />
        {sentTo && <div className="alert">Invitation sent to {sentTo}.</div>}
        <Field
          label="Email"
          type="email"
          required
          placeholder="friend@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <SelectField
          label="Role"
          value={role}
          onChange={(e) => setRole(e.target.value as TripRole)}
          options={ROLE_OPTIONS}
        />
        {guests.length > 0 && (
          <SelectField
            label="This person is already a guest on the trip"
            value={guestMemberId}
            onChange={(e) => setGuestMemberId(e.target.value)}
            options={[
              { value: '', label: 'No, a new traveller' },
              ...guests.map((g) => ({ value: g.id, label: `Yes: ${g.displayName}` })),
            ]}
          />
        )}
        <button className="btn" type="submit" disabled={action.busy}>
          {action.busy ? 'Sending…' : 'Send invitation'}
        </button>
      </form>
    </section>
  );
}

// a participant without an account (ar-14), e.g. a friend who won't use the app.
function AddGuestCard({ tripId, onAdded }: { tripId: string; onAdded: () => void }) {
  const [name, setName] = useState('');
  const action = useAction();

  // sends the form
  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const ok = await action.run(() =>
      api(`/trips/${tripId}/guests`, { method: 'POST', body: { displayName: name } }),
      `${name.trim()} added as a guest`,
    );
    if (ok) {
      setName('');
      onAdded();
    }
  }

  return (
    <section className="card card-stone">
      <h3 style={{ marginBottom: 4 }}>Add a guest</h3>
      <p className="muted" style={{ marginBottom: 14 }}>
        For travellers without an account. If they sign up later, invite them and pick their guest name to keep
        their history.
      </p>
      <form className="stack" style={{ gap: 12 }} onSubmit={handleSubmit}>
        <ErrorAlert error={action.error} />
        <Field label="Name" required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
        <button className="btn btn-ghost" type="submit" disabled={action.busy}>
          {action.busy ? 'Adding…' : 'Add guest'}
        </button>
      </form>
    </section>
  );
}

// invitations nobody has answered yet; owners and editors can withdraw them.
function PendingInvitationsCard({
  tripId,
  invitations,
  onChange,
}: {
  tripId: string;
  invitations: TripInvitation[];
  onChange: () => void;
}) {
  const action = useAction();

  // withdraws an open invitation
  async function cancel(invitation: TripInvitation) {
    const ok = await action.run(() =>
      api(`/trips/${tripId}/invitations/${invitation.id}`, { method: 'DELETE' }),
      'Invitation cancelled',
    );
    if (ok) onChange();
  }

  return (
    <section className="card card-open">
      <div className="card-title">
        <h3>Waiting for an answer</h3>
      </div>
      <ErrorAlert error={action.error} />
      <ul className="member-list">
        {invitations.map((invitation) => (
          <li key={invitation.id}>
            <span className="who">
              <strong>{invitation.email}</strong>
              <span className="muted">
                {ROLE_LABEL[invitation.role]}
                {invitation.guestMember && ` · claims guest “${invitation.guestMember.displayName}”`}
                {` · invited by ${invitation.invitedBy.name}`}
              </span>
            </span>
            <button
              type="button"
              className="btn btn-ghost btn-small"
              disabled={action.busy}
              onClick={() => cancel(invitation)}
            >
              Cancel
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

// what each role may do
function RolesCard() {
  return (
    <section className="card card-open">
      <p className="eyebrow">Who can do what</p>
      <dl className="definition">
        <dt>Owner</dt>
        <dd>Everything, including roles, removing people and deleting the trip.</dd>
        <dt>Editor</dt>
        <dd>Edits the plan, invites people, adds and removes guests.</dd>
        <dt>Viewer</dt>
        <dd>Sees the trip. Can leave at any time.</dd>
      </dl>
    </section>
  );
}
