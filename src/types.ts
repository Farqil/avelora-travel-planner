export type TripType = 'round' | 'one'
export type Mode = 'Airplane' | 'Train' | 'Bus' | 'Other'

/** Where a price came from. Never show a price without one of these. */
export type PriceSource = 'realtime' | 'indicative' | 'sample' | 'manual'

export interface TransportOption {
  id: string
  mode: Mode
  provider: string
  /** Price per person for the whole trip chosen (both ways on a round trip). */
  pricePerPerson: number
  source: PriceSource
  /** ISO timestamp of when the price was obtained, when known (needed for API data). */
  fetchedAt?: string
  bookingUrl?: string
}

export interface Extra {
  id: string
  name: string
  amount: number
}

/** Form fields are kept as strings so inputs can be empty while typing. */
export interface Plan {
  from: string
  to: string
  travelers: string
  currency: string
  tripType: TripType
  departDate: string
  returnDate: string
  budget: string
  options: TransportOption[]
  selectedId: string | null
  extras: Extra[]
}

export interface SearchQuery {
  from: string
  to: string
  travelers: number
  tripType: TripType
  departDate: string
  returnDate: string
}
