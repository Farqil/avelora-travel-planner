import { useState } from 'react'
import type { Plan } from '../types'
import { newId } from '../modules/id'
import { formatMoney, parseAmount } from '../modules/trip'

interface Props {
  plan: Plan
  onChange: (patch: Partial<Plan>) => void
}

export default function BudgetSection({ plan, onChange }: Props) {
  const [name, setName] = useState('')
  const [amount, setAmount] = useState('')
  const [error, setError] = useState('')

  const add = () => {
    const a = parseAmount(amount)
    if (!name.trim() || a === null) return setError('Enter a name and an amount of 0 or more.')
    setError('')
    onChange({ extras: [...plan.extras, { id: newId(), name: name.trim(), amount: a }] })
    setName('')
    setAmount('')
  }

  return (
    <section>
      <h2>Budget</h2>
      <div className="grid">
        <label>Total budget
          <input type="number" min={0} step="0.01" inputMode="decimal" placeholder="0.00" value={plan.budget} onChange={(e) => onChange({ budget: e.target.value })} />
        </label>
      </div>
      <h3 className="mt">Other estimated expenses</h3>
      <div className="grid mt-s">
        <label>Name<input value={name} placeholder="e.g. Lodging" onChange={(e) => setName(e.target.value)} /></label>
        <label>Amount (total)<input type="number" min={0} step="0.01" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
      </div>
      <div className="row"><button onClick={add}>Add expense</button></div>
      <p className="err" role="alert">{error}</p>
      <div className="tbl">
        <table className="narrow">
          <tbody>
            {plan.extras.length === 0 && <tr><td className="hint">No extra expenses yet.</td></tr>}
            {plan.extras.map((x) => (
              <tr key={x.id}>
                <td>{x.name}</td>
                <td className="n">{formatMoney(x.amount, plan.currency)}</td>
                <td className="n"><button className="link" onClick={() => onChange({ extras: plan.extras.filter((e) => e.id !== x.id) })}>Remove</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
