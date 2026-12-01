import type { Plan } from '../types'
import { todayISO } from '../modules/trip'

interface Props {
  plan: Plan
  error: string
  onChange: (patch: Partial<Plan>) => void
  /** Ongoing or completed trips may keep a departure date in the past. */
  allowPastDeparture: boolean
}

export default function TripSection({ plan, error, onChange, allowPastDeparture }: Props) {
  return (
    <section id="trip-details">
      <h2>Trip</h2>
      <p className="hint">Type any city or station name.</p>
      <div className="grid">
        <label>From
          <input value={plan.from} placeholder="e.g. Jakarta" autoComplete="off" onChange={(e) => onChange({ from: e.target.value })} />
        </label>
        <label>To
          <input value={plan.to} placeholder="e.g. Yogyakarta" autoComplete="off" onChange={(e) => onChange({ to: e.target.value })} />
        </label>
        <label>Travelers
          <input type="number" min={1} max={50} step={1} inputMode="numeric" value={plan.travelers} onChange={(e) => onChange({ travelers: e.target.value })} />
        </label>
        <label>Currency (code)
          <input value={plan.currency} maxLength={3} autoComplete="off" onChange={(e) => onChange({ currency: e.target.value })} />
        </label>
      </div>
      <div className="grid mt">
        <div>
          <label>Trip type</label>
          <div className="seg">
            <label><input type="radio" name="tt" checked={plan.tripType === 'round'} onChange={() => onChange({ tripType: 'round' })} />Round trip</label>
            <label><input type="radio" name="tt" checked={plan.tripType === 'one'} onChange={() => onChange({ tripType: 'one' })} />One way</label>
          </div>
        </div>
        <label>Departure date
          <input type="date" value={plan.departDate} min={allowPastDeparture ? undefined : todayISO()} onChange={(e) => onChange({ departDate: e.target.value })} />
        </label>
        {plan.tripType === 'round' && (
          <label>Return date
            <input type="date" value={plan.returnDate} min={plan.departDate || undefined} onChange={(e) => onChange({ returnDate: e.target.value })} />
          </label>
        )}
      </div>
      <p className="err" role="alert">{error}</p>
    </section>
  )
}
