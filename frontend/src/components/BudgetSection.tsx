import { useState } from 'react'
import type { Plan } from '../types'
import { newId } from '../modules/id'
import { formatMoney, parseAmount } from '../modules/trip'
import AmountHint from './AmountHint'

interface Props {
  plan: Plan
  onChange: (patch: Partial<Plan>) => void
}

export default function BudgetSection({ plan, onChange }: Props) {
  const [name, setName] = useState('')
  const [amount, setAmount] = useState('')
  const [error, setError] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)

  const clearForm = () => { setName(''); setAmount(''); setError(''); setEditingId(null) }

  const submit = () => {
    const a = parseAmount(amount)
    if (!name.trim() || a === null) return setError('Enter a name and an amount of 0 or more.')
    const item = { name: name.trim(), amount: a }
    onChange({
      extras: editingId
        ? plan.extras.map((x) => (x.id === editingId ? { ...x, ...item } : x))
        : [...plan.extras, { id: newId(), ...item }],
    })
    clearForm()
  }

  return (
    <section id="budget">
      <h2>Budget</h2>
      <div className="grid">
        <label>Total budget
          <input type="number" min={0} step="any" inputMode="decimal" placeholder="0" value={plan.budget} onChange={(e) => onChange({ budget: e.target.value })} />
          <AmountHint value={plan.budget} currency={plan.currency} />
        </label>
      </div>
      <h3 className="mt">{editingId ? 'Edit expense' : 'Other estimated expenses'}</h3>
      <div className="grid mt-s">
        <label>Name<input value={name} placeholder="e.g. Lodging" onChange={(e) => setName(e.target.value)} /></label>
        <label>Amount (total)
          <input type="number" min={0} step="any" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
          <AmountHint value={amount} currency={plan.currency} />
        </label>
      </div>
      <div className="row">
        <button onClick={submit}>{editingId ? 'Save changes' : 'Add expense'}</button>
        {editingId && <button className="sec" onClick={clearForm}>Cancel</button>}
      </div>
      <p className="err" role="alert">{error}</p>
      <div className="tbl">
        <table className="narrow">
          <tbody>
            {plan.extras.length === 0 && <tr><td className="hint">No extra expenses yet.</td></tr>}
            {plan.extras.map((x) => (
              <tr key={x.id}>
                <td>{x.name}</td>
                <td className="n">{formatMoney(x.amount, plan.currency)}</td>
                <td className="n">
                  <button className="link edit" onClick={() => { setEditingId(x.id); setName(x.name); setAmount(String(x.amount)); setError('') }}>Edit</button>
                  <button className="link" onClick={() => { if (editingId === x.id) clearForm(); onChange({ extras: plan.extras.filter((e) => e.id !== x.id) }) }}>Remove</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
