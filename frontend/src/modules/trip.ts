import type { Plan } from '../types'

export const emptyPlan: Plan = {
  from: '',
  to: '',
  travelers: '1',
  currency: 'IDR',
  tripType: 'round',
  departDate: '',
  returnDate: '',
  budget: '',
  options: [],
  selectedId: null,
  extras: [],
}

export const parseAmount = (v: string): number | null => {
  const n = parseFloat(v)
  return Number.isFinite(n) && n >= 0 ? n : null
}

export const parseTravelers = (v: string): number => {
  const n = parseInt(v, 10)
  return n > 0 && n <= 50 ? n : 0
}

/** Today's date as YYYY-MM-DD in the user's local time zone. */
export const todayISO = (): string =>
  new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)

export interface ValidateOptions {
  /** True for trips that are under way or finished, whose departure is legitimately in the past. */
  allowPastDeparture?: boolean
}

/** Trip statuses whose departure date may already have passed. */
export const allowsPastDeparture = (status: string | null | undefined): boolean =>
  status === 'ONGOING' || status === 'COMPLETED'

/** Returns an error message, or '' when the trip fields are valid. */
export function validateTrip(p: Plan, options: ValidateOptions = {}): string {
  if (!p.from.trim() || !p.to.trim()) return 'Enter both a departure and a destination.'
  if (!parseTravelers(p.travelers)) return 'Enter between 1 and 50 travelers.'
  if (!p.departDate) return 'Choose a departure date.'
  if (!options.allowPastDeparture && p.departDate < todayISO()) {
    return 'The departure date is in the past. If the trip has started, set its status to Ongoing or Completed.'
  }
  if (p.tripType === 'round') {
    if (!p.returnDate) return 'Choose a return date for a round trip.'
    if (p.returnDate < p.departDate) return 'The return date must be on or after the departure date.'
  }
  return ''
}

export function currencyCode(v: string): string {
  const c = (v || 'IDR').toUpperCase()
  return /^[A-Z]{3}$/.test(c) ? c : 'IDR'
}

export function formatMoney(n: number, currency: string): string {
  const code = currencyCode(currency)
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency: code }).format(n)
  } catch {
    return `${code} ${n.toFixed(2)}`
  }
}
