import { useState } from 'react'
import type { Plan } from './types'
import { emptyPlan, validateTrip } from './modules/trip'
import { localTripStorage } from './modules/storage'
import TripSection from './components/TripSection'
import TransportSection from './components/TransportSection'
import BudgetSection from './components/BudgetSection'
import SummarySection from './components/SummarySection'

// To add accounts later, swap this for a remote TripStorage implementation.
const storage = localTripStorage

export default function App() {
  const [plan, setPlan] = useState<Plan>(emptyPlan)
  const [tripError, setTripError] = useState('')
  const [status, setStatus] = useState('')
  const [notice, setNotice] = useState('')

  const change = (patch: Partial<Plan>) => {
    setPlan((p) => ({ ...p, ...patch }))
    setTripError('')
  }

  const save = async () => {
    const e = validateTrip(plan)
    setTripError(e)
    if (e) return window.scrollTo({ top: 0, behavior: 'smooth' })
    try {
      const s = await storage.save(plan)
      setStatus(`Saved in this browser at ${new Date(s.savedAt).toLocaleTimeString()}.`)
    } catch {
      setStatus('Could not save. Your browser may block local storage.')
    }
  }

  const load = async () => {
    try {
      const s = await storage.load()
      if (!s) return setStatus('No saved trip found in this browser.')
      setPlan({ ...emptyPlan, ...s.plan })
      setStatus(`Loaded trip saved ${new Date(s.savedAt).toLocaleString()}.`)
    } catch {
      setStatus('Could not read the saved trip.')
    }
  }

  const reset = () => {
    if (!window.confirm('Clear this plan? Your saved trip stays in the browser until you save again.')) return
    setPlan(emptyPlan)
    setTripError('')
    setStatus('')
  }

  return (
    <main>
      <header>
        <h1>Avelora</h1>
        <p>Plan the basics of a trip: pick your route, compare transport prices, and see what is left of your budget.</p>
      </header>
      <TripSection plan={plan} error={tripError} onChange={change} />
      <TransportSection plan={plan} onChange={change} validate={() => validateTrip(plan)} onTripError={setTripError} onNotice={(m) => { setNotice(m); setTimeout(() => setNotice(''), 2500) }} />
      <BudgetSection plan={plan} onChange={change} />
      <SummarySection plan={plan} status={status} onSave={save} onLoad={load} onReset={reset} />
      <details>
        <summary>Data sources and limitations</summary>
        <ul>
          <li><strong>Prices:</strong> every price comes from you. Avelora does not fetch fares. Sample data is invented for demonstration and is not a real fare.</li>
          <li><strong>Source labels:</strong> “Real-time” and “Indicative” are set by you and are not verified. “Sample” is built in. “My own quote” is a figure you obtained elsewhere.</li>
          <li><strong>Provider links:</strong> Google Flights, Rome2Rio and Omio open in a new tab. Search pages may not prefill every field, and their prices are not imported here.</li>
          <li><strong>Currency:</strong> the code only changes how amounts are shown. There is no conversion.</li>
          <li><strong>Saving:</strong> your plan is stored in this browser only. Clearing site data or using another device removes it.</li>
        </ul>
      </details>
      {notice && <div id="toast" role="status">{notice}</div>}
    </main>
  )
}
