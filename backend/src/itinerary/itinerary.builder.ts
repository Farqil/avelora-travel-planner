import { ExpenseCategory } from '../finance/entities/expense.entity';
import { TransportMode } from '../planning/entities/transport-plan.entity';
import type { SpendingView, StayView, TransportView } from '../planning/planning.service';

/** One line on a day of the itinerary. */
export interface ItineraryEntry {
  kind: 'transport' | 'check-in' | 'check-out' | 'activity';
  /** The transport leg, stay or activity it comes from; edit it there. */
  sourceId: string;
  /** 'HH:MM' or null when it has no time ("anytime"). */
  startTime: string | null;
  endTime: string | null;
  title: string;
  /** Only for transport. */
  mode: TransportMode | null;
  category: ExpenseCategory;
  /** Where to be: the departure city for transport, the stay's city, the activity's place. */
  place: string | null;
  /** Extra line: the airline or operator for transport. */
  detail: string | null;
  notes: string | null;
  /** Cost for one traveller. Check-in and check-out are 0: the stay is counted once, in the plan. */
  perPerson: number;
  /** True when its time overlaps another entry on the same day. */
  overlaps: boolean;
}

export interface ItineraryDay {
  /** 'YYYY-MM-DD' */
  date: string;
  /** 1 for the trip's first day. Null for a day outside the trip's dates. */
  dayNumber: number | null;
  /** True when something is planned on a day before the start or after the end of the trip. */
  outsideTrip: boolean;
  entries: ItineraryEntry[];
  /** Where the group sleeps that night. */
  stayTonight: { sourceId: string; name: string; location: string | null } | null;
  /** Activities that day, per traveller (food, tickets...). Transport and stays are fixed costs. */
  spendingPerPerson: number;
}

export interface ItineraryInput {
  startDate: string | null;
  endDate: string | null;
  transports: TransportView[];
  stays: StayView[];
  activities: SpendingView[];
}

/** Trips longer than this show only the days that have something planned. */
const MAX_DAYS = 120;

/** "2027-01-15" + 1 -> "2027-01-16" (UTC, so no time-zone shifts). */
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/**
 * Within a day: check-out first, then everything with a time in time order, then untimed
 * transport and activities, then check-in. Ties keep the order they came in.
 */
function slot(entry: ItineraryEntry): [number, string] {
  if (entry.kind === 'check-out' && !entry.startTime) return [0, ''];
  if (entry.kind === 'check-in' && !entry.startTime) return [3, ''];
  return entry.startTime ? [1, entry.startTime] : [2, ''];
}

/** Marks entries whose times overlap. An entry without an end time is a moment at its start time. */
function markOverlaps(entries: ItineraryEntry[]): void {
  const timed = entries.filter((e) => e.startTime);
  for (let i = 0; i < timed.length; i++) {
    for (let j = i + 1; j < timed.length; j++) {
      const a = timed[i];
      const b = timed[j];
      const aEnd = a.endTime ?? a.startTime!;
      const bEnd = b.endTime ?? b.startTime!;
      if (a.startTime === b.startTime || (a.startTime! < bEnd && b.startTime! < aEnd)) {
        a.overlaps = true;
        b.overlaps = true;
      }
    }
  }
}

/**
 * Builds the day-by-day itinerary (AR-27, AR-28) from the plan: transport legs on their
 * departure day, check-in and check-out of every stay, and every activity that has a day.
 * Every day of the trip is listed, even empty ones, so there is room to plan them.
 */
export function buildItinerary(input: ItineraryInput): { days: ItineraryDay[]; unscheduled: ItineraryEntry[] } {
  const byDate = new Map<string, ItineraryEntry[]>();
  const add = (date: string, entry: ItineraryEntry) => byDate.set(date, [...(byDate.get(date) ?? []), entry]);
  const base = { endTime: null, mode: null, detail: null, notes: null, perPerson: 0, overlaps: false };

  for (const leg of input.transports) {
    if (!leg.departureDate) continue;
    add(leg.departureDate, {
      ...base,
      kind: 'transport',
      sourceId: leg.id,
      startTime: leg.departureTime,
      title: `${leg.origin} → ${leg.destination}`,
      mode: leg.mode,
      category: ExpenseCategory.TRANSPORT,
      place: leg.origin,
      detail: leg.operator,
      notes: leg.notes,
      perPerson: leg.perPerson,
    });
  }
  for (const stay of input.stays) {
    const common = { ...base, sourceId: stay.id, startTime: null, category: ExpenseCategory.ACCOMMODATION, place: stay.location };
    add(stay.checkIn, { ...common, kind: 'check-in', title: `Check in: ${stay.name}` });
    add(stay.checkOut, { ...common, kind: 'check-out', title: `Check out: ${stay.name}` });
  }
  const unscheduled: ItineraryEntry[] = [];
  for (const item of input.activities) {
    const entry: ItineraryEntry = {
      ...base,
      kind: 'activity',
      sourceId: item.id,
      startTime: item.startTime,
      endTime: item.endTime,
      title: item.title,
      category: item.category,
      place: item.place,
      notes: item.notes,
      perPerson: item.perPerson,
    };
    if (item.date) add(item.date, entry);
    else unscheduled.push(entry);
  }

  // Every day of the trip, plus any day outside it that has something planned.
  const { startDate, endDate } = input;
  const hasRange = Boolean(startDate && endDate && endDate >= startDate && daysBetween(startDate, endDate) < MAX_DAYS);
  const dates = new Set(byDate.keys());
  if (hasRange) {
    for (let date = startDate!; date <= endDate!; date = addDays(date, 1)) dates.add(date);
  }
  const sorted = [...dates].sort();
  const first = hasRange ? startDate! : sorted[0];

  const days = sorted.map((date): ItineraryDay => {
    const entries = (byDate.get(date) ?? [])
      .map((entry, index) => ({ entry, index }))
      .sort((x, y) => {
        const [a, at] = slot(x.entry);
        const [b, bt] = slot(y.entry);
        return a - b || at.localeCompare(bt) || x.index - y.index;
      })
      .map(({ entry }) => entry);
    markOverlaps(entries);
    const outsideTrip = hasRange && (date < startDate! || date > endDate!);
    const stay = input.stays.find((s) => s.checkIn <= date && date < s.checkOut);
    return {
      date,
      dayNumber: outsideTrip ? null : daysBetween(first, date) + 1,
      outsideTrip,
      entries,
      stayTonight: stay ? { sourceId: stay.id, name: stay.name, location: stay.location } : null,
      spendingPerPerson: entries.filter((e) => e.kind === 'activity').reduce((sum, e) => sum + e.perPerson, 0),
    };
  });

  return { days, unscheduled };
}
