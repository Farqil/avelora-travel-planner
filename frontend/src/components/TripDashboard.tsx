import { useEffect, useState, type FormEvent } from 'react'

type TripStatus = 'DRAFT' | 'PLANNING' | 'UPCOMING' | 'ONGOING' | 'COMPLETED'

interface Trip {
  id: string
  title: string
  status: TripStatus
  origin: string | null
  destination: string | null
  departDate: string | null
  returnDate: string | null
  travelers: number
  updatedAt: string
}

interface TripPage {
  items: Trip[]
  pagination: { page: number; limit: number; total: number; pages: number }
}

const STATUSES: TripStatus[] = ['DRAFT', 'PLANNING', 'UPCOMING', 'ONGOING', 'COMPLETED']
const STATUS_LABEL: Record<TripStatus, string> = {
  DRAFT: 'Draft', PLANNING: 'Planning', UPCOMING: 'Upcoming', ONGOING: 'Ongoing', COMPLETED: 'Completed',
}

async function responseError(response: Response) {
  const payload = await response.json().catch(() => ({})) as { message?: string | string[] }
  return Array.isArray(payload.message) ? payload.message.join(' ') : payload.message || `Request failed (${response.status}).`
}

export default function TripDashboard({
  request,
  displayName,
  onLogout,
  onOpenTrip,
}: {
  request: (path: string, init?: RequestInit) => Promise<Response>
  displayName: string
  onLogout: () => Promise<void>
  onOpenTrip: (trip: Trip) => void
}) {
  const [result, setResult] = useState<TripPage | null>(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage] = useState(1)
  const [title, setTitle] = useState('')
  const [editing, setEditing] = useState<Trip | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const trips = result?.items ?? []
  const upcomingCount = trips.filter((trip) => trip.status === 'UPCOMING' || trip.status === 'ONGOING').length
  const draftCount = trips.filter((trip) => trip.status === 'DRAFT' || trip.status === 'PLANNING').length

  const focusCreate = () => document.getElementById('new-trip-title')?.focus()

  const loadTrips = async () => {
    const params = new URLSearchParams({ page: String(page), limit: '8' })
    if (search.trim()) params.set('search', search.trim())
    if (statusFilter) params.set('status', statusFilter)
    const response = await request(`/api/trips?${params.toString()}`)
    if (!response.ok) throw new Error(await responseError(response))
    const data = await response.json() as TripPage
    setResult(data)
    if (data.items.length === 0 && data.pagination.pages > 0 && page > data.pagination.pages) {
      setPage(data.pagination.pages)
    }
  }

  useEffect(() => {
    let active = true
    request(`/api/trips?page=${page}&limit=8${search.trim() ? `&search=${encodeURIComponent(search.trim())}` : ''}${statusFilter ? `&status=${statusFilter}` : ''}`)
      .then(async (response) => {
        if (!response.ok) throw new Error(await responseError(response))
        return response.json() as Promise<TripPage>
      })
      .then((data) => { if (active) setResult(data) })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : 'Could not load trips.') })
    return () => { active = false }
  }, [request, page, search, statusFilter])

  const createTrip = async (event: FormEvent) => {
    event.preventDefault()
    const cleanTitle = title.trim()
    if (!cleanTitle) return
    setBusy(true)
    setError('')
    try {
      const response = await request('/api/trips', { method: 'POST', body: JSON.stringify({ title: cleanTitle }) })
      if (!response.ok) throw new Error(await responseError(response))
      const trip = await response.json() as Trip
      setTitle('')
      onOpenTrip(trip)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not create trip.')
    } finally {
      setBusy(false)
    }
  }

  const saveEdit = async (event: FormEvent) => {
    event.preventDefault()
    if (!editing) return
    setBusy(true)
    setError('')
    try {
      const response = await request(`/api/trips/${editing.id}`, {
        method: 'PATCH', body: JSON.stringify({ title: editing.title.trim(), status: editing.status }),
      })
      if (!response.ok) throw new Error(await responseError(response))
      setEditing(null)
      setNotice('Trip updated.')
      await loadTrips()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update trip.')
    } finally {
      setBusy(false)
    }
  }

  const deleteTrip = async (trip: Trip) => {
    if (!window.confirm(`Delete “${trip.title}”? This also deletes its saved plan.`)) return
    setError('')
    try {
      const response = await request(`/api/trips/${trip.id}`, { method: 'DELETE' })
      if (!response.ok) throw new Error(await responseError(response))
      setNotice('Trip deleted.')
      await loadTrips()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not delete trip.')
    }
  }

  return (
    <main className="dashboard-main">
      <nav className="brandbar" aria-label="Main navigation">
        <a className="brandmark" href="#home" aria-label="Avelora home"><img src="/logo/logo-icon.svg" alt="" /><span>Avelora</span></a>
        <div className="brandbar-account"><span className="avatar" aria-hidden="true">{displayName.slice(0, 1).toUpperCase()}</span><span className="account-name">{displayName}</span><button className="link" onClick={() => { void onLogout() }}>Sign out</button></div>
      </nav>
      <header className="dashboard-hero" id="home">
        <div className="hero-copy">
          <p className="eyebrow">BEYOND EVERY DESTINATION <span>·</span> AVELORA</p>
          <h1>Go somewhere.<br /><em>Feel everything.</em></h1>
          <p>Every good journey begins long before the first step. Give your plans a place to take shape.</p>
          <button className="hero-cta" onClick={focusCreate}>Plan a new trip <span aria-hidden="true">↘</span></button>
        </div>
        <div className="hero-illustration" aria-hidden="true">
          <svg viewBox="0 0 440 360" role="presentation">
            <defs>
              <linearGradient id="posterSky" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#D7E1DE"/><stop offset="1" stopColor="#F2E9D8"/></linearGradient>
              <linearGradient id="posterSea" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#9FB5B5"/><stop offset="1" stopColor="#6F9299"/></linearGradient>
              <clipPath id="posterArch"><path d="M50 320V174a158 158 0 0 1 316 0v146z"/></clipPath>
            </defs>
            <g clipPath="url(#posterArch)">
              <path fill="url(#posterSky)" d="M45 15h330v305H45z"/>
              <circle cx="278" cy="105" r="38" fill="#E7CFA5" opacity=".92"/>
              <path d="m35 240 96-112 51 57 61-88 132 147v85H35z" fill="#A9B8AF"/>
              <path d="m165 183 18 2 20-27 17 25 22 3-39-63z" fill="#F7F3E9" opacity=".86"/>
              <path d="M35 234q74-35 141 2t141-2 84 1v111H35z" fill="url(#posterSea)"/>
              <path d="M37 260q55-15 112 0t114 0 112 0 30-1M42 282q62-13 121 0t115 0 105-1" fill="none" stroke="#E8E4D8" strokeWidth="2" opacity=".74"/>
              <path d="M81 285q81-50 165-6t94-109" fill="none" stroke="#F8F4EA" strokeWidth="2" strokeDasharray="4 7"/>
              <circle cx="81" cy="285" r="5" fill="#F8F4EA"/><circle cx="340" cy="170" r="5" fill="#F8F4EA"/>
              <path d="M45 304q55-16 111 0t112 0 112 0v28H45z" fill="#557B7D"/>
            </g>
            <path d="M50 320V174a158 158 0 0 1 316 0v146" fill="none" stroke="#FDFBF5" strokeWidth="2"/>
            <text x="208" y="345" textAnchor="middle" className="poster-caption">A V E L O R A   A T L A S</text>
          </svg>
          <span className="hero-note">THE WORLD, AT YOUR OWN PACE</span>
          <div className="hero-location"><span className="location-dot"/><span><small>YOUR NEXT CHAPTER</small><strong>Starts with a daydream</strong></span><span className="location-arrow">↗</span></div>
        </div>
        <div className="hero-stats" aria-label="Trip overview">
          <div><strong>{result?.pagination.total ?? '—'}</strong><span>All journeys</span></div>
          <div><strong>{upcomingCount}</strong><span>Upcoming on this page</span></div>
          <div><strong>{draftCount}</strong><span>Drafts on this page</span></div>
        </div>
      </header>

      <section className="trip-create">
        <div className="create-copy"><span className="create-icon" aria-hidden="true">＋</span><div><p className="eyebrow">A NEW CHAPTER</p><h2>Where to next?</h2><p className="hint">Give your journey a name. You can fill in the details as you go.</p></div></div>
        <form className="create-trip-form" onSubmit={(event) => { void createTrip(event) }}>
          <label>
            <span className="sr">Trip title</span>
            <input id="new-trip-title" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} placeholder="e.g. A slow summer in Kyoto" required />
          </label>
          <button disabled={busy || !title.trim()}>{busy ? 'Creating…' : 'Create journey'} <span aria-hidden="true">→</span></button>
        </form>
      </section>

      <section className="trip-list-section">
        <div className="trip-list-heading">
          <div><p className="eyebrow">YOUR COLLECTION</p><h2>My journeys</h2><p className="hint">{result ? `${result.pagination.total} thoughtfully planned ${result.pagination.total === 1 ? 'journey' : 'journeys'}` : 'Gathering your journeys…'}</p></div>
          <label className="search-field"><span className="sr">Search trips</span><span className="search-icon" aria-hidden="true">⌕</span><input value={search} onChange={(event) => { setPage(1); setSearch(event.target.value) }} placeholder="Find a trip or destination" /></label>
        </div>

        <div className="trip-filter-chips" role="group" aria-label="Filter trips by status">
          <button className={!statusFilter ? 'active' : ''} onClick={() => { setPage(1); setStatusFilter('') }}>All journeys</button>
          {STATUSES.map((value) => <button className={statusFilter === value ? 'active' : ''} key={value} onClick={() => { setPage(1); setStatusFilter(statusFilter === value ? '' : value) }}>{STATUS_LABEL[value]}</button>)}
        </div>

        {error && <p className="err" role="alert">{error}</p>}
        {notice && <p className="trip-notice" role="status">{notice}</p>}
        {result?.items.length === 0 ? (
          <p className="trip-empty">{search || statusFilter ? 'No trips match these filters.' : 'No trips yet. Create one above to get started.'}</p>
        ) : (
          <div className="trip-cards">
            {result?.items.map((trip) => (
              <article className={`trip-card trip-card-${trip.status.toLowerCase()}`} key={trip.id}>
                <div className="trip-card-art" aria-hidden="true"><span className="art-sun"/><span className="art-hill hill-back"/><span className="art-hill hill-front"/><span className="art-route"/></div>
                <div className="trip-card-main">
                  <div className="trip-card-meta"><span className={`tag trip-status ${trip.status.toLowerCase()}`}>{STATUS_LABEL[trip.status]}</span><span className="trip-updated">{new Date(trip.updatedAt).toLocaleDateString()}</span></div>
                  <h3>{trip.title}</h3>
                  <p className="trip-route"><span>{trip.origin || 'Choose your origin'}</span><i aria-hidden="true">→</i><span>{trip.destination || 'Choose a destination'}</span></p>
                  <div className="trip-card-foot"><span>{trip.departDate ? `${trip.departDate.slice(0, 10)}${trip.returnDate ? ` — ${trip.returnDate.slice(0, 10)}` : ''}` : 'Dates not set'}</span><span className="trip-travelers">♧ {trip.travelers} traveler{trip.travelers === 1 ? '' : 's'}</span></div>
                </div>
                <div className="trip-card-actions">
                  <button className="open-trip" onClick={() => onOpenTrip(trip)}>Open journey <span aria-hidden="true">↗</span></button>
                  <button className="card-more" aria-label={`Edit ${trip.title}`} onClick={() => setEditing(trip)}>···</button>
                </div>
              </article>
            ))}
          </div>
        )}
        {result && result.pagination.pages > 1 && (
          <div className="trip-pagination">
            <button className="sec" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Previous</button>
            <span>Page {page} of {result.pagination.pages}</span>
            <button className="sec" disabled={page >= result.pagination.pages} onClick={() => setPage((current) => current + 1)}>Next</button>
          </div>
        )}
      </section>

      {editing && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditing(null) }}>
        <section className="trip-edit-modal" role="dialog" aria-modal="true" aria-labelledby="edit-trip-title">
          <h2 id="edit-trip-title">Edit trip</h2>
          <form onSubmit={(event) => { void saveEdit(event) }}>
            <label>Trip title<input value={editing.title} onChange={(event) => setEditing({ ...editing, title: event.target.value })} maxLength={120} required /></label>
            <label>Status<select value={editing.status} onChange={(event) => setEditing({ ...editing, status: event.target.value as TripStatus })}>
              {STATUSES.map((value) => <option key={value} value={value}>{STATUS_LABEL[value]}</option>)}
            </select></label>
            <div className="row"><button disabled={busy || !editing.title.trim()}>Save changes</button><button type="button" className="sec" onClick={() => setEditing(null)}>Cancel</button><button type="button" className="link" onClick={() => { void deleteTrip(editing); setEditing(null) }}>Delete trip</button></div>
          </form>
        </section>
      </div>}
    </main>
  )
}
