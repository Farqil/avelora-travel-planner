import { describe, expect, it } from 'vitest'
import { calculate } from './budget'
import { emptyPlan } from './trip'
import type { Plan } from '../types'

const base: Plan = {
  ...emptyPlan,
  travelers: '3',
  budget: '1000',
  options: [{ id: 'a', mode: 'Train', provider: 'X', pricePerPerson: 100, source: 'manual' }],
  selectedId: 'a',
  extras: [{ id: 'e1', name: 'Lodging', amount: 250 }],
}

describe('calculate', () => {
  it('computes transport, extras, total and remaining', () => {
    const c = calculate(base)
    expect(c.transport).toBe(300)
    expect(c.extras).toBe(250)
    expect(c.total).toBe(550)
    expect(c.remaining).toBe(450)
    expect(c.percentUsed).toBe(55)
  })
  it('reports a negative remaining when over budget', () => {
    expect(calculate({ ...base, budget: '500' }).remaining).toBe(-50)
  })
  it('has no remaining amount when budget is empty', () => {
    expect(calculate({ ...base, budget: '' }).remaining).toBeNull()
  })
  it('counts no transport when nothing is selected', () => {
    expect(calculate({ ...base, selectedId: null }).transport).toBe(0)
  })
  it('counts no transport for invalid traveler counts', () => {
    expect(calculate({ ...base, travelers: '0' }).transport).toBe(0)
    expect(calculate({ ...base, travelers: '' }).transport).toBe(0)
  })
  it('avoids floating point drift', () => {
    const c = calculate({ ...base, extras: [{ id: 'a', name: 'a', amount: 0.1 }, { id: 'b', name: 'b', amount: 0.2 }], selectedId: null })
    expect(c.extras).toBe(0.3)
  })
})
