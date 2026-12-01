import { useEffect, useState } from 'react'
import type { Plan } from './types'
import { allowsPastDeparture, emptyPlan, validateTrip } from './modules/trip'
import { legacyTripStorage } from './modules/storage'
import { AuthProvider, useAuth } from './auth/auth-context'
import AuthScreen from './components/AuthScreen'
import TripDashboard from './components/TripDashboard'
import TripSection from './components/TripSection'
import TransportSection from './components/TransportSection'
import BudgetSection from './components/BudgetSection'
import SummarySection from './components/SummarySection'

interface TripSummary {
  id: string
  title: string
}

interface SelectedTrip extends TripSummary {
  ownerId: string
}

interface TripDetail extends TripSummary {
  status: string
  planData: Plan | null
  updatedAt: string
}

interface SavedPlanResponse {
  version: 1
  savedAt: string
  plan: Plan
}

export default function App() {
  return <AuthProvider><AppContent /></AuthProvider>
}

function AppContent() {
  const auth = useAuth()
  const [selectedTrip, setSelectedTrip] = useState<SelectedTrip | null>(null)
  if (auth.loading) return <main><p className="hint">Restoring your session…</p></main>
  if (!auth.user) return <AuthScreen />
  if (!selectedTrip || selectedTrip.ownerId !== auth.user.id) {
    return <TripDashboard
      request={auth.request}
      displayName={auth.user.displayName}
      onLogout={auth.logout}
      onOpenTrip={(trip) => setSelectedTrip({ id: trip.id, title: trip.title, ownerId: auth.user!.id })}
    />
  }
  return <PlannerApp
    request={auth.request}
    displayName={auth.user.displayName}
    trip={selectedTrip}
    onBack={() => setSelectedTrip(null)}
    onLogout={auth.logout}
  />
}

function PlannerApp({ request, displayName, trip, onBack, onLogout }: {
  request: (path: string, init?: RequestInit) => Promise<Response>
  displayName: string
  trip: TripSummary
  onBack: () => void
  onLogout: () => Promise<void>
}) {
  const [plan, setPlan] = useState<Plan>(emptyPlan)
  const [tripError, setTripError] = useState('')
  const [status, setStatus] = useState('Loading trip…')
  const [notice, setNotice] = useState('')
  const [tripStatus, setTripStatus] = useState<string | null>(null)
  const validationOptions = { allowPastDeparture: allowsPastDeparture(tripStatus) }
  const validate = () => validateTrip(plan, validationOptions)

  const change = (patch: Partial<Plan>) => {
    setPlan((current) => ({ ...current, ...patch }))
    setTripError('')
  }

  const load = async () => {
    try {
      const response = await request(`/api/trips/${trip.id}`)
      if (!response.ok) throw new Error('Could not load trip.')
      const detail = await response.json() as TripDetail
      setTripStatus(detail.status)
      if (detail.planData && typeof detail.planData === 'object') {
        setPlan({ ...emptyPlan, ...detail.planData })
        setStatus(`Loaded plan updated ${new Date(detail.updatedAt).toLocaleString()}.`)
        return
      }

      // A plan from the pre-account version of Avelora is imported into the
      // first empty trip opened, then removed from the browser.
      const legacy = legacyTripStorage.load()
      if (legacy) {
        const imported = await request(`/api/trips/${trip.id}/plan`, {
          method: 'PUT', body: JSON.stringify({ plan: legacy.plan }),
        })
        if (!imported.ok) throw new Error('Could not import the browser trip.')
        legacyTripStorage.clear()
        const saved = await imported.json() as SavedPlanResponse
        setPlan({ ...emptyPlan, ...saved.plan })
        setStatus('Imported your saved browser trip into this trip.')
      } else {
        setPlan(emptyPlan)
        setStatus('Add the trip details below, then save your plan.')
      }
    } catch {
      setStatus('Could not load this trip. Check that the Avelora API is running.')
    }
  }

  const save = async () => {
    const error = validate()
    setTripError(error)
    if (error) return window.scrollTo({ top: 0, behavior: 'smooth' })
    try {
      const response = await request(`/api/trips/${trip.id}/plan`, {
        method: 'PUT', body: JSON.stringify({ plan }),
      })
      if (!response.ok) throw new Error('Could not save trip.')
      const saved = await response.json() as SavedPlanResponse
      setStatus(`Saved to your account at ${new Date(saved.savedAt).toLocaleTimeString()}.`)
    } catch {
      setStatus('Could not save to your account. Check that the Avelora API is running.')
    }
  }

  useEffect(() => { void load() }, [trip.id])

  const reset = () => {
    if (!window.confirm('Clear this plan? The saved version stays in your account until you save again.')) return
    setPlan(emptyPlan)
    setTripError('')
    setStatus('Plan cleared in this workspace. Save to update your account.')
  }

  return (
    <main className="workspace-main">
      <nav className="brandbar" aria-label="Trip navigation">
        <a className="brandmark" href="#workspace" aria-label="Avelora trip workspace"><img src="/logo/logo-icon.svg" alt="" /><span>Avelora</span></a>
        <div className="brandbar-account"><button className="workspace-back" onClick={onBack}>← My journeys</button><span className="avatar" aria-hidden="true">{displayName.slice(0, 1).toUpperCase()}</span><button className="link" onClick={() => { void onLogout() }}>Sign out</button></div>
      </nav>
      <header>
        <p className="eyebrow">TRIP WORKSPACE</p>
        <h1 id="workspace">{trip.title}</h1>
        <p>Plan the route, compare transport prices, and see what is left of your budget.</p>
      </header>
      <nav className="workspace-nav" aria-label="Workspace sections">
        <a href="#trip-details">Trip details</a><a href="#transport">Transport</a><a href="#budget">Budget</a><a href="#summary">Summary</a>
      </nav>
      <TripSection plan={plan} error={tripError} onChange={change} allowPastDeparture={validationOptions.allowPastDeparture} />
      <TransportSection plan={plan} onChange={change} validate={validate} onTripError={setTripError} onNotice={(message) => { setNotice(message); setTimeout(() => setNotice(''), 2500) }} />
      <BudgetSection plan={plan} onChange={change} />
      <SummarySection plan={plan} tripIssue={validate()} status={status} onSave={save} onLoad={load} onReset={reset} />
      <details>
        <summary>Data sources and limitations</summary>
        <ul>
          <li><strong>Prices:</strong> every price comes from you. Avelora does not fetch fares. Sample data is invented for demonstration and is not a real fare.</li>
          <li><strong>Source labels:</strong> “Real-time” and “Indicative” are set by you and are not verified. “Sample” is built in. “My own quote” is a figure you obtained elsewhere.</li>
          <li><strong>Provider links:</strong> Google Flights, Rome2Rio and Omio open in a new tab. Search pages may not prefill every field, and their prices are not imported here.</li>
          <li><strong>Currency:</strong> the code only changes how amounts are shown. There is no conversion.</li>
          <li><strong>Saving:</strong> this plan is stored in your Avelora account and can be opened from another device.</li>
        </ul>
      </details>
      {notice && <div id="toast" role="status">{notice}</div>}
    </main>
  )
}
