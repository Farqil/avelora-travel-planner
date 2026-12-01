import type { Plan } from '../types'

export interface SavedPlan {
  version: 1
  savedAt: string
  plan: Plan
}

/**
 * The plan saved in this browser by the pre-account version of Avelora.
 * It is imported into the user's account once, then removed, so it is not
 * copied into every new trip (or into another account on the same browser).
 */
const KEY = 'avelora.trip.v2'

export const legacyTripStorage = {
  /** Returns the legacy plan, or null when there is none or it cannot be read. */
  load(): SavedPlan | null {
    try {
      const raw = localStorage.getItem(KEY)
      if (!raw) return null
      const data = JSON.parse(raw) as SavedPlan
      if (data?.version !== 1 || !data.plan || !Array.isArray(data.plan.options)) {
        this.clear() // unreadable data would never import; drop it
        return null
      }
      if (!Array.isArray(data.plan.extras)) data.plan.extras = []
      return data
    } catch {
      return null
    }
  },
  clear(): void {
    try {
      localStorage.removeItem(KEY)
    } catch {
      // Storage may be unavailable (private mode, blocked site data).
    }
  },
}
