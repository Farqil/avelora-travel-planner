import type { Plan } from '../types'
import { calculate } from '../modules/budget'
import { formatMoney, parseTravelers } from '../modules/trip'
import { SOURCE_LABEL } from '../modules/transport'

interface Props {
  plan: Plan
  /** The trip-details validation message, or '' when the details are complete. */
  tripIssue: string
  status: string
  onSave: () => void
  onLoad: () => void
  onReset: () => void
}

export default function SummarySection({ plan, tripIssue, status, onSave, onLoad, onReset }: Props) {
  const c = calculate(plan)
  const money = (v: number) => formatMoney(v, plan.currency)
  const option = plan.options.find((o) => o.id === plan.selectedId)
  const dates = plan.departDate
    ? plan.departDate + (plan.tripType === 'round' && plan.returnDate ? ` to ${plan.returnDate}` : ' (one way)')
    : 'Not set'
  const missing = [
    tripIssue,
    option ? '' : 'Select a transportation option.',
    c.budget === null ? 'Enter your total budget to see the remaining amount.' : '',
  ].filter(Boolean)
  const over = c.remaining !== null && c.remaining < 0

  const rows: Array<[string, React.ReactNode]> = [
    ['Route', `${plan.from.trim() || '–'} → ${plan.to.trim() || '–'}`],
    ['Dates', dates],
    ['Travelers', parseTravelers(plan.travelers) || '–'],
    ['Transportation', option ? `${option.mode}${option.provider ? `, ${option.provider}` : ''} (${SOURCE_LABEL[option.source]})` : 'None selected'],
    ['Transportation cost', money(c.transport)],
    ['Additional expenses', money(c.extras)],
    ['Total estimated expenses', <span className="total">{money(c.total)}</span>],
    ['Budget', c.budget === null ? 'Not set' : money(c.budget)],
    ['Remaining', c.remaining === null ? '–' : <span className={over ? 'bad' : 'good'}>{money(c.remaining)}{over ? ' over budget' : ''}</span>],
  ]

  return (
    <section className="dark" id="summary">
      <h2>Summary</h2>
      <dl className="sum">
        {rows.map(([k, v]) => (<div key={k} className="sumrow"><dt>{k}</dt><dd>{v}</dd></div>))}
      </dl>
      <div className={`bar${over ? ' over' : ''}`} title={c.budget ? `${Math.round(c.percentUsed)}% of budget used` : ''}>
        <i style={{ width: `${c.percentUsed}%` }} />
      </div>
      {missing.length > 0 && (
        <div className="missing"><strong>To complete your plan:</strong><ul>{missing.map((m) => <li key={m}>{m}</li>)}</ul></div>
      )}
      <div className="row">
        <button onClick={onSave}>Save trip</button>
        <button className="sec" onClick={onLoad}>Load saved trip</button>
        <button className="sec" onClick={() => window.print()}>Print</button>
        <button className="sec" onClick={onReset}>Start over</button>
      </div>
      <p className="hint mt-s" role="status">{status}</p>
    </section>
  )
}
