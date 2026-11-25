import type { Plan } from '../types'

export interface SavedPlan {
  version: 1
  savedAt: string
  plan: Plan
}

/**
 * Persistence is async so a remote, account-based implementation (login) can
 * replace LocalTripStorage later without touching the UI.
 */
export interface TripStorage {
  load(): Promise<SavedPlan | null>
  save(plan: Plan): Promise<SavedPlan>
}

const KEY = 'avelora.trip.v2'

export const localTripStorage: TripStorage = {
  async load() {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const data = JSON.parse(raw) as SavedPlan
    if (data?.version !== 1 || !data.plan || !Array.isArray(data.plan.options)) {
      throw new Error('Saved data is not in a supported format.')
    }
    if (!Array.isArray(data.plan.extras)) data.plan.extras = []
    return data
  },
  async save(plan) {
    const saved: SavedPlan = { version: 1, savedAt: new Date().toISOString(), plan }
    localStorage.setItem(KEY, JSON.stringify(saved))
    return saved
  },
}
