import { useState } from 'react'
import type { Mode, Plan, PriceSource, TransportOption } from '../types'
import { newId } from '../modules/id'
import { formatMoney, parseAmount, parseTravelers } from '../modules/trip'
import { SOURCE_LABEL, providerLinks, sampleProvider } from '../modules/transport'
import AmountHint from './AmountHint'

interface Props {
  plan: Plan
  onChange: (patch: Partial<Plan>) => void
  /** Returns an error message when the trip fields are incomplete. */
  validate: () => string
  onTripError: (msg: string) => void
  onNotice: (msg: string) => void
}

const MODES: Mode[] = ['Airplane', 'Train', 'Bus', 'Other']
const MANUAL_SOURCES: PriceSource[] = ['manual', 'realtime', 'indicative']

export default function TransportSection({ plan, onChange, validate, onTripError, onNotice }: Props) {
  const [mode, setMode] = useState<Mode>('Airplane')
  const [provider, setProvider] = useState('')
  const [price, setPrice] = useState('')
  const [source, setSource] = useState<PriceSource>('manual')
  const [error, setError] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [sort, setSort] = useState<'added' | 'price'>('added')
  const n = parseTravelers(plan.travelers)
  const links = providerLinks(plan)
  const money = (v: number) => formatMoney(v, plan.currency)
  const lowest = plan.options.length > 1 ? Math.min(...plan.options.map((o) => o.pricePerPerson)) : null
  const rows = sort === 'price' ? [...plan.options].sort((a, b) => a.pricePerPerson - b.pricePerPerson) : plan.options

  const clearForm = () => {
    setEditingId(null); setMode('Airplane'); setProvider(''); setPrice(''); setSource('manual'); setError('')
  }

  const submit = () => {
    const p = parseAmount(price)
    if (!p) return setError('Enter a price per person greater than 0.')
    const entry = { mode, provider: provider.trim(), pricePerPerson: p, source }
    if (editingId) {
      onChange({ options: plan.options.map((o) => (o.id === editingId ? { ...o, ...entry, fetchedAt: undefined } : o)) })
    } else {
      const o: TransportOption = { id: newId(), ...entry }
      onChange({ options: [...plan.options, o], selectedId: plan.selectedId ?? o.id })
    }
    clearForm()
  }

  const edit = (o: TransportOption) => {
    setEditingId(o.id); setMode(o.mode); setProvider(o.provider); setPrice(String(o.pricePerPerson))
    // An edited sample price is now the user's own number.
    setSource(o.source === 'sample' ? 'manual' : o.source); setError('')
  }

  const loadSample = async () => {
    const e = validate()
    onTripError(e)
    if (e) return window.scrollTo({ top: 0, behavior: 'smooth' })
    const fresh = await sampleProvider.search({ from: plan.from, to: plan.to, travelers: n, tripType: plan.tripType, departDate: plan.departDate, returnDate: plan.returnDate })
    const kept = plan.options.filter((o) => o.source !== 'sample') // avoid duplicate sample rows
    const selectedId = kept.some((o) => o.id === plan.selectedId) ? plan.selectedId : kept[0]?.id ?? fresh[0]?.id ?? null
    onChange({ options: [...kept, ...fresh], selectedId })
    onNotice('Sample data added. These are not real prices.')
  }

  const remove = (id: string) => {
    const options = plan.options.filter((o) => o.id !== id)
    if (editingId === id) clearForm()
    onChange({ options, selectedId: plan.selectedId === id ? options[0]?.id ?? null : plan.selectedId })
  }

  return (
    <section id="transport">
      <h2>Transportation</h2>
      <p className="note"><strong>No live prices.</strong> Avelora has no provider connection yet, so it cannot show real-time prices or availability. Use the provider links to check current fares, then enter the quote you find below. Each option is labeled with where its price came from.</p>
      <div className="prov">
        {links.length === 0 && <span className="hint">Enter a route above to get provider links.</span>}
        {links.map((l) => <a key={l.label} href={l.url} target="_blank" rel="noopener noreferrer">{l.label}</a>)}
      </div>
      <h3>{editingId ? 'Edit option' : 'Add an option'}</h3>
      <div className="grid mt-s">
        <label>Mode
          <select value={mode} onChange={(e) => setMode(e.target.value as Mode)}>{MODES.map((m) => <option key={m}>{m}</option>)}</select>
        </label>
        <label>Provider or note
          <input value={provider} placeholder="e.g. Airline, operator" onChange={(e) => setProvider(e.target.value)} />
        </label>
        <label>Price per person
          <input type="number" min={0} step="any" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
          <AmountHint value={price} currency={plan.currency} />
        </label>
        <label>Price source
          <select value={source} onChange={(e) => setSource(e.target.value as PriceSource)}>
            {MANUAL_SOURCES.map((s) => <option key={s} value={s}>{s === 'realtime' ? 'Real-time (checked just now)' : s === 'indicative' ? 'Indicative (typical range)' : SOURCE_LABEL[s]}</option>)}
          </select>
        </label>
      </div>
      <div className="row">
        <button onClick={submit}>{editingId ? 'Save changes' : 'Add option'}</button>
        {editingId ? <button className="sec" onClick={clearForm}>Cancel</button> : <button className="sec" onClick={loadSample}>Load sample data</button>}
      </div>
      <p className="hint mt-s">Price per person covers the whole trip you chose (both ways for a round trip). Total = price per person × travelers. “Lowest” marks the cheapest price among the options listed here, not the cheapest fare available.</p>
      <p className="err" role="alert">{error}</p>
      {plan.options.length > 1 && (
        <div className="sortbar">
          <label>Sort by
            <select value={sort} onChange={(e) => setSort(e.target.value as 'added' | 'price')}>
              <option value="added">Order added</option>
              <option value="price">Price, low to high</option>
            </select>
          </label>
        </div>
      )}
      <div className="tbl">
        <table>
          <caption className="sr">Transportation options</caption>
          <thead><tr><th>Choose</th><th>Mode</th><th>Provider</th><th>Source</th><th className="n">Per person</th><th className="n">Total</th><th /></tr></thead>
          <tbody>
            {rows.map((o) => (
              <tr key={o.id} className={plan.selectedId === o.id ? 'sel' : ''}>
                <td><input type="radio" name="pick" aria-label={`Select ${o.mode} ${o.provider}`} className="auto" checked={plan.selectedId === o.id} onChange={() => onChange({ selectedId: o.id })} /></td>
                <td>{o.mode}</td>
                <td>{o.provider || '–'}</td>
                <td><span className={`tag ${o.source}`}>{SOURCE_LABEL[o.source]}</span></td>
                <td className="n">{money(o.pricePerPerson)} {o.pricePerPerson === lowest && <span className="tag low">Lowest</span>}</td>
                <td className="n">{money(o.pricePerPerson * n)}</td>
                <td className="n"><button className="link edit" onClick={() => edit(o)}>Edit</button><button className="link" onClick={() => remove(o.id)}>Remove</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {plan.options.length === 0 && <p className="hint">No options yet. Add one above to continue.</p>}
    </section>
  )
}
