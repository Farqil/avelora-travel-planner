import { formatMoney, parseAmount } from '../modules/trip'

/** Shows the typed number as formatted money, so large amounts (e.g. IDR) are easy to read. */
export default function AmountHint({ value, currency }: { value: string; currency: string }) {
  const n = parseAmount(value)
  return <span className="amt" aria-live="polite">{n && n > 0 ? `= ${formatMoney(n, currency)}` : ''}</span>
}
