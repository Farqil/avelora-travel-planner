import { ChevronDown, Paperclip, Plus, Receipt, Trash2, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { useAuth } from '../auth/useAuth';
import { ErrorAlert } from '../components/ErrorAlert';
import { Field, SelectField } from '../components/Field';
import { Pagination } from '../components/Pagination';
import { Segmented } from '../components/Segmented';
import { TripPage } from '../components/TripPage';
import { api } from '../lib/api';
import { useConfirm } from '../lib/feedback';
import { CATEGORY_LABEL, formatDate, rupiah, today } from '../lib/format';
import { CATEGORY_ICON } from '../lib/icons';
import { EXPENSE_CATEGORIES, FIXED_CATEGORIES } from '../lib/types';
import type { Expense, ExpenseCategory, ExpenseType, Paginated, TripDetail, TripMember } from '../lib/types';
import { useAction } from '../lib/useAction';
import { useApi } from '../lib/useApi';

const PAGE_SIZE = 10;
const CATEGORY_OPTIONS = EXPENSE_CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABEL[c] }));

// expenses tab (ar-37 to ar-39): record spending, split shared costs, attach receipts
export function TripExpensesPage() {
  return <TripPage>{(trip, me) => <ExpensesBody trip={trip} me={me} />}</TripPage>;
}

// the expenses page once the trip is loaded
function ExpensesBody({ trip, me }: { trip: TripDetail; me: TripMember }) {
  // filters live in the url, like on my trips
  const [params, setParams] = useSearchParams();
  const [adding, setAdding] = useState(false);
  const filters = {
    search: params.get('search') ?? '',
    category: params.get('category') ?? '',
    type: params.get('type') ?? '',
    memberId: params.get('memberId') ?? '',
  };
  const page = Number(params.get('page') ?? 1);
  const filtered = Object.values(filters).some(Boolean);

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
  const pageTotal = data?.data.reduce((sum, e) => sum + e.amount, 0) ?? 0;

  return (
    <div className="stack-lg">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h2>Expenses</h2>
          <p className="muted">
            {data ? `${data.meta.total} ${data.meta.total === 1 ? 'expense' : 'expenses'}` : ' '}
            {data && data.data.length > 0 && ` · ${rupiah(pageTotal)} on this page`}
          </p>
        </div>
        {!adding && (
          <button type="button" className="btn" onClick={() => setAdding(true)}>
            <Plus size={18} aria-hidden="true" /> New expense
          </button>
        )}
      </div>

      {adding && (
        <AddExpenseCard
          trip={trip}
          me={me}
          onAdded={reload}
          onClose={() => setAdding(false)}
        />
      )}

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
            <h3>{filtered ? 'Nothing matches these filters' : 'No expenses yet'}</h3>
            <p className="muted">Shared costs are split automatically.</p>
          </div>
        )}

        {data && data.data.length > 0 && (
          <ul className="expense-list" style={{ opacity: loading ? 0.6 : 1 }}>
            {data.data.map((expense) => (
              <ExpenseItem key={expense.id} expense={expense} me={me} onChange={reload} />
            ))}
          </ul>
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

// one expense; click to see who carries what, the receipt and actions
function ExpenseItem({ expense, me, onChange }: { expense: Expense; me: TripMember; onChange: () => void }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const action = useAction();
  const fileInput = useRef<HTMLInputElement>(null);
  const confirm = useConfirm();
  const Icon = CATEGORY_ICON[expense.category];
  // mirrors finance.rules.ts: editors manage all, viewers their own
  const canManage = me.role !== 'VIEWER' || expense.createdById === user?.id;
  const split =
    expense.type === 'PERSONAL'
      ? 'Personal'
      : `Shared by ${expense.shares.length} · ${rupiah(expense.shares[0]?.amount ?? 0)} each`;

  // deletes the expense after confirming
  async function remove() {
    const sure = await confirm({
      title: `Delete "${expense.title}"?`,
      message: 'Its split and receipt are deleted too.',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!sure) return;
    const ok = await action.run(
      () => api(`/trips/${expense.tripId}/expenses/${expense.id}`, { method: 'DELETE' }),
      'Expense deleted',
    );
    if (ok) onChange();
  }

  // attaches a receipt photo or pdf
  async function uploadReceipt(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const form = new FormData();
    form.append('file', file);
    const ok = await action.run(
      () => api(`/trips/${expense.tripId}/expenses/${expense.id}/receipt`, { method: 'POST', form }),
      'Receipt attached',
    );
    if (ok) onChange();
  }

  return (
    <li className={`expense-item${open ? ' is-open' : ''}`}>
      <button type="button" className="expense-head" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className={`plan-icon${FIXED_CATEGORIES.includes(expense.category) ? ' fixed' : ''}`} aria-hidden="true">
          <Icon size={18} strokeWidth={1.8} />
        </span>
        <span className="expense-text">
          <strong>{expense.title}</strong>
          <span className="muted">
            {formatDate(expense.spentOn)} · paid by {expense.paidBy.displayName} · {split}
          </span>
        </span>
        <span className="expense-amount">
          <strong>{rupiah(expense.amount)}</strong>
          {expense.receiptUrl && <Paperclip size={14} aria-label="Has a receipt" />}
        </span>
        <ChevronDown className="chevron" size={18} aria-hidden="true" />
      </button>

      {open && (
        <div className="expense-body reveal">
          <ErrorAlert error={action.error} />
          <ul className="share-list">
            {expense.shares.map((share) => (
              <li key={share.id}>
                <span>{share.member.displayName}</span>
                <span className="amount">{rupiah(share.amount)}</span>
              </li>
            ))}
          </ul>
          <div className="row" style={{ gap: 8 }}>
            {expense.receiptUrl && (
              <a className="btn btn-ghost btn-small" href={expense.receiptUrl} target="_blank" rel="noreferrer">
                <Paperclip size={15} aria-hidden="true" /> View receipt
              </a>
            )}
            {canManage && (
              <>
                <button className="btn btn-ghost btn-small" type="button" disabled={action.busy} onClick={() => fileInput.current?.click()}>
                  <Upload size={15} aria-hidden="true" /> {expense.receiptUrl ? 'Replace receipt' : 'Add receipt'}
                </button>
                <button className="btn btn-ghost btn-small danger-text" type="button" disabled={action.busy} onClick={remove}>
                  <Trash2 size={15} aria-hidden="true" /> Delete
                </button>
                <input ref={fileInput} type="file" accept=".jpg,.jpeg,.png,.webp,.pdf" hidden onChange={uploadReceipt} />
              </>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

// new expense form; viewers can only record what they paid
function AddExpenseCard({
  trip,
  me,
  onAdded,
  onClose,
}: {
  trip: TripDetail;
  me: TripMember;
  onAdded: () => void;
  onClose: () => void;
}) {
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

  const shared = type === 'SHARED';
  const perPerson = shared && participantIds.length > 0 ? Math.ceil(Number(amount || 0) / participantIds.length) : 0;

  // adds or removes someone from the split
  function toggle(id: string) {
    setParticipantIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  }

  // saves the expense and keeps the form open for the next one
  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const ok = await action.run(
      () =>
        api(`/trips/${trip.id}/expenses`, {
          method: 'POST',
          body: {
            title,
            amount: Number(amount),
            spentOn,
            category,
            type,
            paidById,
            ...(shared && { participantIds }),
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
    <section className="card reveal">
      <div className="card-title">
        <h3>New expense</h3>
        <button type="button" className="btn btn-ghost btn-small" onClick={onClose}>
          Close
        </button>
      </div>
      <form className="form-grid" onSubmit={handleSubmit}>
        {Boolean(action.error) && (
          <div className="full">
            <ErrorAlert error={action.error} />
          </div>
        )}
        <Field label="What was it?" required maxLength={120} placeholder="Seafood dinner" value={title} onChange={(e) => setTitle(e.target.value)} />
        <Field
          label="Amount (Rp)"
          type="number"
          required
          min={1}
          step={1}
          placeholder="300000"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />

        <div className="field full">
          <span className="field-label">Category</span>
          <div className="choice-chips" role="radiogroup" aria-label="Category">
            {EXPENSE_CATEGORIES.map((c) => {
              const Icon = CATEGORY_ICON[c];
              return (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={category === c}
                  className={category === c ? 'active' : ''}
                  onClick={() => setCategory(c)}
                >
                  <Icon size={15} aria-hidden="true" /> {CATEGORY_LABEL[c]}
                </button>
              );
            })}
          </div>
          {FIXED_CATEGORIES.includes(category) && (
            <span className="field-hint">Doesn't count against the budget left to spend.</span>
          )}
        </div>

        <Field label="Date" type="date" required value={spentOn} onChange={(e) => setSpentOn(e.target.value)} />
        <SelectField
          label="Paid by"
          value={paidById}
          disabled={!canEdit}
          onChange={(e) => setPaidById(e.target.value)}
          options={trip.members.map((m) => ({ value: m.id, label: m.id === me.id ? `${m.displayName} (you)` : m.displayName }))}
        />

        <div className="full">
          <Segmented
            label="Who pays for it?"
            value={type}
            onChange={setType}
            options={[
              { value: 'SHARED', label: 'Shared, split equally' },
              { value: 'PERSONAL', label: 'Only the payer' },
            ]}
          />
        </div>

        {shared && (
          <fieldset className="field full split-field reveal">
            <legend className="field-label">Split between</legend>
            <div className="checks">
              {trip.members.map((m) => (
                <label key={m.id}>
                  <input type="checkbox" checked={participantIds.includes(m.id)} onChange={() => toggle(m.id)} />
                  {m.displayName}
                </label>
              ))}
            </div>
            <span className="field-hint">
              {participantIds.length === 0
                ? 'Pick at least one person.'
                : perPerson > 0
                  ? `${rupiah(perPerson)} each for ${participantIds.length} ${participantIds.length === 1 ? 'person' : 'people'}`
                  : `${participantIds.length} ${participantIds.length === 1 ? 'person' : 'people'}`}
            </span>
          </fieldset>
        )}

        <div className="full row">
          <button className="btn" type="submit" disabled={action.busy || (shared && participantIds.length === 0)}>
            {action.busy ? 'Saving…' : 'Add expense'}
          </button>
        </div>
      </form>
    </section>
  );
}
