import type { PriceSource, SearchQuery, TransportOption } from '../types'
import { newId } from './id'

export const SOURCE_LABEL: Record<PriceSource, string> = {
  realtime: 'Real-time',
  indicative: 'Indicative',
  sample: 'Sample',
  manual: 'My own quote',
}

/**
 * Every price source implements this interface. A future API provider (for
 * example a cached-price API) is added as another PriceProvider; the UI and the
 * budget maths do not change. A provider must label each option with the
 * correct PriceSource and set fetchedAt for anything coming from an API.
 */
export interface PriceProvider {
  id: string
  label: string
  search(query: SearchQuery): Promise<TransportOption[]>
}

/** Demo data only. These are invented numbers, never real fares. */
export const sampleProvider: PriceProvider = {
  id: 'sample',
  label: 'Sample data',
  async search() {
    const rows: Array<[TransportOption['mode'], string, number]> = [
      ['Airplane', 'Sample airline', 120],
      ['Train', 'Sample rail', 45],
      ['Bus', 'Sample coach', 25],
    ]
    return rows.map(([mode, provider, pricePerPerson]) => ({
      id: newId(),
      mode,
      provider,
      pricePerPerson,
      source: 'sample' as const,
    }))
  },
}

export interface ProviderLink {
  label: string
  url: string
}

/** Outbound search links. Avelora does not import prices from these sites. */
export function providerLinks(q: Pick<SearchQuery, 'from' | 'to' | 'tripType' | 'departDate' | 'returnDate'>): ProviderLink[] {
  const f = q.from.trim()
  const t = q.to.trim()
  if (!f || !t) return []
  const text =
    `Flights from ${f} to ${t}` +
    (q.departDate ? ` on ${q.departDate}` : '') +
    (q.tripType === 'round' && q.returnDate ? ` returning ${q.returnDate}` : '')
  return [
    { label: 'Flights on Google Flights', url: `https://www.google.com/travel/flights?q=${encodeURIComponent(text)}` },
    { label: 'All modes on Rome2Rio', url: `https://www.rome2rio.com/map/${encodeURIComponent(f)}/${encodeURIComponent(t)}` },
    { label: 'Trains and buses on Omio', url: 'https://www.omio.com/' },
  ]
}
