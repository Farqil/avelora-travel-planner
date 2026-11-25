import type { Plan } from '../types'
import { parseAmount, parseTravelers } from './trip'

const round2 = (n: number) => Math.round(n * 100) / 100

export interface BudgetResult {
  transport: number
  extras: number
  total: number
  budget: number | null
  /** budget - total; negative means over budget. null when no budget is set. */
  remaining: number | null
  percentUsed: number
}

/** total = (price per person x travelers) + extras. Remaining = budget - total. */
export function calculate(plan: Plan): BudgetResult {
  const option = plan.options.find((o) => o.id === plan.selectedId)
  const transport = option ? round2(option.pricePerPerson * parseTravelers(plan.travelers)) : 0
  const extras = round2(plan.extras.reduce((sum, x) => sum + x.amount, 0))
  const total = round2(transport + extras)
  const budget = parseAmount(plan.budget)
  const remaining = budget === null ? null : round2(budget - total)
  const percentUsed = budget && budget > 0 ? Math.min(100, round2((total / budget) * 100)) : 0
  return { transport, extras, total, budget, remaining, percentUsed }
}
