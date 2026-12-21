import { Receipt } from 'lucide-react';
import { useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { useAuth } from '../auth/useAuth';
import { ErrorAlert } from '../components/ErrorAlert';
import { Field, SelectField } from '../components/Field';
import { Pagination } from '../components/Pagination';
import { TripPage } from '../components/TripPage';
import { api } from '../lib/api';
import { CATEGORY_LABEL, formatDate, rupiah, today } from '../lib/format';
import { EXPENSE_CATEGORIES, FIXED_CATEGORIES } from '../lib/types';
import type { Expense, ExpenseCategory, ExpenseType, Paginated, TripDetail, TripMember } from '../lib/types';
import { useConfirm } from '../lib/feedback';
import { useAction } from '../lib/useAction';
import { useApi } from '../lib/useApi';

const PAGE_SIZE = 10;
const CATEGORY_OPTIONS = EXPENSE_CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABEL[c] }));

// expenses tab (ar-37 to ar-39): record spending, split shared costs, attach receipts.
export function TripExpensesPage() {
  return <TripPage>{(trip, me) => <ExpensesBody trip={trip} me={me} />}</TripPage>;
}

// the expenses page once the trip is loaded
function ExpensesBody({ trip, me }: { trip: TripDetail; me: TripMember }) {
  // filters live in the url, like on my trips.
  const [params, setParams] = useSearchParams();
  const filters = {
    search: params.get('search') ?? '',
    category: params.get('category') ?? '',
    type: params.get('type') ?? '',
    memberId: params.get('memberId') ?? '',
  };
  const page = Number(params.get('page') ?? 1);

  // changes filters in the url, back to page 1
  function update(changes: Record<string, string>) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    if (!('page' in changes)) next.delete('page');
    setParams(next);
  }

  const query = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
  for (const [key, value] of Object.entries(filters)) if (value) query.set(key, value);
  const { data, error, loading, reload } = useApi<Paginated<Expense>>(`/trips/${trip.id}/expenses?${query}`);

  return (
    <div className="stack-lg">
      <AddExpenseCard trip={trip} me={me} onAdded={reload} />
      <div className="stack">
        <div className="toolbar toolbar-4" role="search">
          <Field
            label="Search"
            type="search"
            placeholder="Title"
            defaultValue={filters.search}
            onKeyDown={(e) => e.key === 'Enter' && update({ search: e.currentTarget.value.trim() })}
            onBlur={(e) => e.target.value.trim() !== filters.search && update({ search: e.target.value.trim() })}
          />
          <SelectField
            label="Category"
            value={filters.category}
            onChange={(e) => update({ category: e.target.value })}
            options={[{ value: '', label: 'All' }, ...CATEGORY_OPTIONS]}
          />
          <SelectField
            label="Type"
            value={filters.type}
            onChange={(e) => update({ type: e.target.value })}
            options={[
              { value: '', label: 'All' },
              { value: 'SHARED', label: 'Shared' },
              { value: 'PERSONAL', label: 'Personal' },
            ]}
          />
          <SelectField
            label="Involving"
            value={filters.memberId}
            onChange={(e) => update({ memberId: e.target.value })}
            options={[{ value: '', label: 'Anyone' }, ...trip.members.map((m) => ({ value: m.id, label: m.displayName }))]}
          />
        </div>

        <ErrorAlert error={error} />

        {data && data.data.length === 0 && (
          <div className="empty">
            <span className="empty-icon" aria-hidden="true">
              <Receipt size={26} />
            </span>
            <h3>No expenses {Object.values(filters).some(Boolean) ? 'match these filters' : 'yet'}</h3>
            <p className="muted">Record what was spent; shared costs are split automatically.</p>
          </div>
        )}

        {data && data.data.length > 0 && (
          <section className="card" style={{ opacity: loading ? 0.6 : 1 }}>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Expense</th>
                    <th>Paid by</th>
                    <th>Split</th>
                    <th className="num">Amount</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {data.data.map((expense) => (
                    <ExpenseRow key={expense.id} expense={expense} me={me} onChange={reload} />
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {data && (
          <Pagination
            page={data.meta.page}
            totalPages={data.meta.totalPages}
            total={data.meta.total}
            onChange={(p) => update({ page: String(p) })}
            noun={['expense', 'expenses']}
          />
        )}
      </div>
    </div>
  );
}

// one expense with its split, receipt and actions
function ExpenseRow({ expense, me, onChange }: { expense: Expense; me: TripMember; onChange: () => void }) {
  const { user } = useAuth();
  const action = useAction();
  const fileInput = useRef<HTMLInputElement>(null);
  const confirm = useConfirm();
  // mirrors finance.rules.ts: editors manage all, viewers their own
  const canManage = me.role !== 'VIEWER' || expense.createdById === user?.id;

  // deletes the expense after confirming
  async function remove() {
    const sure = await confirm({
      title: `Delete "${expense.title}"?`,
      message: 'Its split and receipt are deleted too.',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!sure) return;
    if (await action.run(() => api(`/trips/${expense.tripId}/expenses/${expense.id}`, { method: 'DELETE' }), 'Expense deleted')) {
      onChange();
    }
  }

  // attaches a receipt photo or pdf
  async function uploadReceipt(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const form = new FormData();
    form.append('file', file);
    if (await action.run(() => api(`/trips/${expense.tripId}/expenses/${expense.id}/receipt`, { method: 'POST', form }), 'Receipt attached')) {
      onChange();
    }
  }

  return (
    <tr>
      <td style={{ whiteSpace: 'nowrap' }}>{formatDate(expense.spentOn)}</td>
      <td>
        <strong>{expense.title}</strong>
        <div className="muted" style={{ fontSize: '0.82rem' }}>
          {CATEGORY_LABEL[expense.category]}
          {expense.receiptUrl && (
            <>
              {' · '}
              <a href={expense.receiptUrl} target="_blank" rel="noreferrer">
                receipt
              </a>
            </>
          )}
        </div>
        <ErrorAlert error={action.error} />
      </td>
      <td>{expense.paidBy.displayName}</td>
      <td>
        {expense.type === 'PERSONAL' ? (
          <span className="muted">Personal</span>
        ) : (
          <span title={expense.shares.map((s) => `${s.member.displayName}: ${rupiah(s.amount)}`).join('\n')}>
            Shared by {expense.shares.length}
            <div className="muted" style={{ fontSize: '0.82rem' }}>
              {rupiah(expense.shares[0]?.amount ?? 0)} each
            </div>
          </span>
        )}
      </td>
      <td className="num">
        <strong>{rupiah(expense.amount)}</strong>
      </td>
      <td style={{ whiteSpace: 'nowrap' }}>
        {canManage && (
          <div className="row" style={{ gap: 6, justifyContent: 'flex-end' }}>
            <button className="btn btn-ghost btn-small" type="button" disabled={action.busy} onClick={() => fileInput.current?.click()}>
              {expense.receiptUrl ? 'New receipt' : 'Receipt'}
            </button>
            <button className="btn btn-ghost btn-small" type="button" disabled={action.busy} onClick={remove}>
              Delete
            </button>
            <input ref={fileInput} type="file" accept=".jpg,.jpeg,.png,.webp,.pdf" hidden onChange={uploadReceipt} />
          </div>
        )}
      </td>
    </tr>
  );
}

// new expense form; viewers can only record what they paid
function AddExpenseCard({ trip, me, onAdded }: { trip: TripDetail; me: TripMember; onAdded: () => void }) {
  const canEdit = me.role !== 'VIEWER';
  const everyone = trip.members.map((m) => m.id);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [spentOn, setSpentOn] = useState(today);
  const [category, setCategory] = useState<ExpenseCategory>('FOOD');
  const [type, setType] = useState<ExpenseType>('SHARED');
  const [paidById, setPaidById] = useState(me.id);
  const [participantIds, setParticipantIds] = useState<string[]>(everyone);
  const action = useAction();

  const perPerson = type === 'SHARED' && participantIds.length > 0 ? Math.floor(Number(amount || 0) / participantIds.length) : 0;

  // adds or removes someone from the split
  function toggle(id: string) {
    setParticipantIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  }

  // saves the expense and resets the form
  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const ok = await action.run(() =>
      api(`/trips/${trip.id}/expenses`, {
        method: 'POST',
        body: {
          title,
          amount: Number(amount),
          spentOn,
          category,
          type,
          paidById,
          ...(type === 'SHARED' && { participantIds }),
        },
      }),
      'Expense added',
    );
    if (ok) {
      setTitle('');
      setAmount('');
      onAdded();
    }
  }

  return (
    <section className="card">
      <p className="eyebrow">New expense</p>
      <form className="form-grid" style={{ gap: 12 }} onSubmit={handleSubmit}>
        {Boolean(action.error) && (
          <div className="full">
            <ErrorAlert error={action.error} />
          </div>
        )}
        <Field label="What was it?" required maxLength={120} placeholder="Seafood dinner" value={title} onChange={(e) => setTitle(e.target.value)} />
        <Field label="Amount (Rp)" type="number" required min={1} step={1} placeholder="300000" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <Field label="Date" type="date" required value={spentOn} onChange={(e) => setSpentOn(e.target.value)} />
        <div>
          <SelectField label="Category" value={category} onChange={(e) => setCategory(e.target.value as ExpenseCategory)} options={CATEGORY_OPTIONS} />
          {FIXED_CATEGORIES.includes(category) && (
            <span className="field-hint" style={{ display: 'block', marginTop: 6 }}>
              Covered by the planned budget: it does not use up the money left for food and the rest.
            </span>
          )}
        </div>
        <SelectField
          label="Paid by"
          value={paidById}
          disabled={!canEdit}
          onChange={(e) => setPaidById(e.target.value)}
          options={trip.members.map((m) => ({ value: m.id, label: m.id === me.id ? `${m.displayName} (you)` : m.displayName }))}
        />
        <SelectField
          label="Who carries it?"
          value={type}
          onChange={(e) => setType(e.target.value as ExpenseType)}
          options={[
            { value: 'SHARED', label: 'Shared — split equally' },
            { value: 'PERSONAL', label: 'Personal — only the payer' },
          ]}
        />
        {type === 'SHARED' && (
          <fieldset className="field full" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend style={{ fontSize: '0.85rem', marginBottom: 6 }}>Split between</legend>
            <div className="checks">
              {trip.members.map((m) => (
                <label key={m.id}>
                  <input type="checkbox" checked={participantIds.includes(m.id)} onChange={() => toggle(m.id)} />
                  {m.displayName}
                </label>
              ))}
            </div>
            {perPerson > 0 && (
              <span className="field-hint" style={{ marginTop: 6 }}>
                About {rupiah(perPerson)} per person
              </span>
            )}
          </fieldset>
        )}
        <div className="full">
          <button className="btn" type="submit" disabled={action.busy || (type === 'SHARED' && participantIds.length === 0)}>
            {action.busy ? 'Saving…' : 'Add expense'}
          </button>
        </div>
      </form>
    </section>
  );
}
