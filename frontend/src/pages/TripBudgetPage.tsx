import { Link } from 'react-router';
import { ErrorAlert } from '../components/ErrorAlert';
import { TripPage } from '../components/TripPage';
import { CATEGORY_LABEL, rupiah } from '../lib/format';
import { EXPENSE_CATEGORIES } from '../lib/types';
import type { FinanceSummary, MemberMoney, TripDetail, TripMember } from '../lib/types';
import { useApi } from '../lib/useApi';
import { Loading } from '../components/Loading';

/** budget tab: budget vs plan vs real spending, and who pays whom */
export function TripBudgetPage() {
  return <TripPage>{(trip, me) => <BudgetBody trip={trip} me={me} />}</TripPage>;
}

/** the budget page once the trip is loaded */
function BudgetBody({ trip, me }: { trip: TripDetail; me: TripMember }) {
  const { data, error } = useApi<FinanceSummary>(`/trips/${trip.id}/finance`);
  if (error) return <ErrorAlert error={error} />;
  if (!data) return <Loading />;

  const { totals } = data;
  return (
    <div className="stack-lg">
      <div className="stats">
        <Stat value={data.budgetPerPerson ? rupiah(data.budgetPerPerson) : '—'} label="Budget per person" />
        <Stat value={rupiah(data.fixedPerPerson)} label="Transport + stay" />
        <Stat value={data.flexiblePerPerson === null ? '—' : rupiah(data.flexiblePerPerson)} label="Spendable per person" />
        <Stat value={rupiah(totals.spent)} label="Spent (all)" />
        <Stat value={rupiah(totals.contributed)} label="Contributed" />
      </div>

      {!data.budgetPerPerson && (
        <div className="alert">
          No budget yet. {me.role !== 'VIEWER' ? 'Set' : 'The owner or an editor sets'} it on the{' '}
          <Link to={`/trips/${trip.id}/planning`}>Planning</Link> tab, once the plan is ready.
        </div>
      )}

      <section className="card">
        <div className="card-title">
          <h3>Per traveller</h3>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Traveller</th>
                <th className="num">Food, souvenirs &amp; more</th>
                <th className="num">Trip cost</th>
                <th className="num">Paid</th>
                <th className="num">Balance</th>
                <th className="num">Contributed</th>
              </tr>
            </thead>
            <tbody>
              {data.members.map((row) => (
                <MemberRow key={row.memberId} row={row} flexible={data.flexiblePerPerson} isMe={row.memberId === me.id} />
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted" style={{ marginTop: 12, fontSize: '0.85rem' }}>
          Transport and accommodation are covered by the fixed part of the budget, so only food, souvenirs,
          activities and other spending count against what is left. Trip cost = personal expenses + your part of
          shared ones. Balance = paid − trip cost: positive gets money back, negative owes.
        </p>
      </section>

      <div className="grid-2" style={{ alignItems: 'start' }}>
        <SettleCard summary={data} />
        <section className="card card-open">
          <div className="card-title">
            <h3>Where the money went</h3>
          </div>
          <dl className="definition">
            {EXPENSE_CATEGORIES.map((category) => (
              <FragmentRow key={category} label={CATEGORY_LABEL[category]} value={rupiah(totals.byCategory[category])} />
            ))}
          </dl>
        </section>
      </div>
    </div>
  );
}

/** one number in the stats row */
function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="stat">
      <span className="value" style={{ fontSize: '1.35rem' }}>
        {value}
      </span>
      <span className="label">{label}</span>
    </div>
  );
}

/** a label and value pair in a definition list */
function FragmentRow({ label, value }: { label: string; value: string }) {
  return (
    <>
      <dt>{label}</dt>
      <dd className="amount" style={{ textAlign: 'left' }}>
        {value}
      </dd>
    </>
  );
}

/** one traveller: spendable budget meter, cost, paid, balance */
function MemberRow({ row, flexible, isMe }: { row: MemberMoney; flexible: number | null; isMe: boolean }) {
  const used = flexible ? Math.min(100, (row.flexibleSpent / flexible) * 100) : row.overBudget ? 100 : 0;
  return (
    <tr>
      <td>
        <strong>{row.displayName}</strong>
        {isMe && <span className="muted"> (you)</span>}
        {row.isGuest && <div className="muted">Guest</div>}
      </td>
      <td className="num">
        {rupiah(row.flexibleSpent)}
        {row.flexibleLeft !== null && (
          <>
            <div className={`meter ${row.overBudget ? 'over' : ''}`} aria-hidden="true">
              <span style={{ width: `${used}%` }} />
            </div>
            <div className={row.overBudget ? 'negative' : 'muted'} style={{ fontSize: '0.8rem' }}>
              {row.overBudget ? `${rupiah(-row.flexibleLeft)} over` : `${rupiah(row.flexibleLeft)} left`}
            </div>
          </>
        )}
      </td>
      <td className="num">{rupiah(row.cost)}</td>
      <td className="num">{rupiah(row.paid)}</td>
      <td className={`num ${row.balance < 0 ? 'negative' : row.balance > 0 ? 'positive' : ''}`}>
        {row.balance > 0 ? '+' : ''}
        {rupiah(row.balance)}
      </td>
      <td className="num">{rupiah(row.contributed)}</td>
    </tr>
  );
}

/** who pays whom to settle up */
function SettleCard({ summary }: { summary: FinanceSummary }) {
  return (
    <section className="card card-strong">
      <p className="eyebrow">Settle up</p>
      {summary.settlements.length === 0 ? (
        <p style={{ color: 'var(--mist)' }}>Everyone is even. Nobody owes anything.</p>
      ) : (
        <ul className="member-list">
          {summary.settlements.map((t) => (
            <li key={`${t.fromMemberId}-${t.toMemberId}`} style={{ borderColor: 'rgb(230 229 223 / 0.15)' }}>
              <span className="who" style={{ color: 'var(--mist)' }}>
                <strong style={{ color: 'var(--mist)' }}>{t.fromName}</strong> pays {t.toName}
              </span>
              <span className="amount" style={{ color: 'var(--mist)', fontWeight: 600 }}>
                {rupiah(t.amount)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
