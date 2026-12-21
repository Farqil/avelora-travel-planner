import { HandCoins } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from '../auth/useAuth';
import { ErrorAlert } from '../components/ErrorAlert';
import { Field, SelectField } from '../components/Field';
import { TripPage } from '../components/TripPage';
import { api } from '../lib/api';
import { formatDate, rupiah, today } from '../lib/format';
import type { Contribution, TripDetail, TripMember } from '../lib/types';
import { useConfirm } from '../lib/feedback';
import { useAction } from '../lib/useAction';
import { useApi } from '../lib/useApi';

// contributions tab (ar-36): money each traveller prepared or deposited for the trip.
export function TripContributionsPage() {
  return <TripPage>{(trip, me) => <ContributionsBody trip={trip} me={me} />}</TripPage>;
}

// the contributions page once the trip is loaded
function ContributionsBody({ trip, me }: { trip: TripDetail; me: TripMember }) {
  const { user } = useAuth();
  const { data, error, reload } = useApi<Contribution[]>(`/trips/${trip.id}/contributions`);
  const action = useAction();
  const confirm = useConfirm();
  const total = data?.reduce((sum, c) => sum + c.amount, 0) ?? 0;

  // deletes a contribution after confirming
  async function remove(contribution: Contribution) {
    const sure = await confirm({ title: 'Delete this contribution?', confirmLabel: 'Delete', danger: true });
    if (!sure) return;
    if (await action.run(() => api(`/trips/${trip.id}/contributions/${contribution.id}`, { method: 'DELETE' }), 'Contribution deleted')) {
      reload();
    }
  }

  return (
    <div className="workspace">
      <div className="stack">
        <ErrorAlert error={error ?? action.error} />
        {data && data.length === 0 && (
          <div className="empty">
            <span className="empty-icon" aria-hidden="true">
              <HandCoins size={26} />
            </span>
            <h3>No contributions yet</h3>
            <p className="muted">Record money someone prepared or put into the group's cash.</p>
          </div>
        )}
        {data && data.length > 0 && (
          <section className="card">
            <div className="card-title">
              <h3>{rupiah(total)} prepared so far</h3>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Traveller</th>
                    <th>Note</th>
                    <th className="num">Amount</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {data.map((c) => (
                    <tr key={c.id}>
                      <td style={{ whiteSpace: 'nowrap' }}>{formatDate(c.paidOn)}</td>
                      <td>{c.member.displayName}</td>
                      <td className="muted">{c.note ?? '—'}</td>
                      <td className="num">
                        <strong>{rupiah(c.amount)}</strong>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {(me.role !== 'VIEWER' || c.createdById === user?.id) && (
                          <button className="btn btn-ghost btn-small" type="button" disabled={action.busy} onClick={() => remove(c)}>
                            Delete
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
      <div className="stack">
        <AddContributionCard trip={trip} me={me} onAdded={reload} />
        <section className="card card-open">
          <p className="muted">
            Contributions are tracked next to expenses. They don't change who owes whom: settling up on the Budget tab
            only looks at who paid and who carried each cost.
          </p>
        </section>
      </div>
    </div>
  );
}

// form to record money someone prepared
function AddContributionCard({ trip, me, onAdded }: { trip: TripDetail; me: TripMember; onAdded: () => void }) {
  const canEdit = me.role !== 'VIEWER';
  const [memberId, setMemberId] = useState(me.id);
  const [amount, setAmount] = useState('');
  const [paidOn, setPaidOn] = useState(today);
  const [note, setNote] = useState('');
  const action = useAction();

  // saves the contribution and clears the form
  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const ok = await action.run(() =>
      api(`/trips/${trip.id}/contributions`, {
        method: 'POST',
        body: { memberId, amount: Number(amount), paidOn, ...(note.trim() && { note }) },
      }),
      'Contribution recorded',
    );
    if (ok) {
      setAmount('');
      setNote('');
      onAdded();
    }
  }

  return (
    <section className="card">
      <p className="eyebrow">New contribution</p>
      <form className="stack" style={{ gap: 12 }} onSubmit={handleSubmit}>
        <ErrorAlert error={action.error} />
        <SelectField
          label="From"
          value={memberId}
          disabled={!canEdit}
          onChange={(e) => setMemberId(e.target.value)}
          options={trip.members.map((m) => ({ value: m.id, label: m.id === me.id ? `${m.displayName} (you)` : m.displayName }))}
        />
        <Field label="Amount (Rp)" type="number" required min={1} step={1} value={amount} onChange={(e) => setAmount(e.target.value)} />
        <Field label="Date" type="date" required value={paidOn} onChange={(e) => setPaidOn(e.target.value)} />
        <Field label="Note" maxLength={200} placeholder="Transfer to Andi" value={note} onChange={(e) => setNote(e.target.value)} />
        <button className="btn" type="submit" disabled={action.busy}>
          {action.busy ? 'Saving…' : 'Add contribution'}
        </button>
      </form>
    </section>
  );
}
