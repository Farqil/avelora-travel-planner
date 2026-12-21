import { ExpenseCategory } from '../finance/entities/expense.entity';
import { TransportMode } from '../planning/entities/transport-plan.entity';
import type {
  SpendingView,
  StayView,
  TransportView,
} from '../planning/planning.service';

// one line on a day of the itinerary
export interface ItineraryEntry {
  kind: 'transport' | 'check-in' | 'check-out' | 'activity';
  // the transport leg, stay or activity it comes from; edit it there
  sourceId: string;
  // 'hh:mm', or null for "anytime"
  startTime: string | null;
  endTime: string | null;
  title: string;
  // transport only
  mode: TransportMode | null;
  category: ExpenseCategory;
  // where to be: departure city, the stay's city or the activity's place
  place: string | null;
  // extra line: the airline or operator
  detail: string | null;
  notes: string | null;
  // cost for one traveller; check-in/out are 0 (the stay is counted once, in the plan)
  perPerson: number;
  // the way back of a round trip (same source, no extra cost)
  returnLeg: boolean;
  // its time clashes with another entry that day
  overlaps: boolean;
}

// one day of the itinerary
export interface ItineraryDay {
  // 'yyyy-mm-dd'
  date: string;
  // 1 for the first day; null outside the trip's dates
  dayNumber: number | null;
  // something is planned before the start or after the end
  outsideTrip: boolean;
  entries: ItineraryEntry[];
  // where the group sleeps that night
  stayTonight: {
    sourceId: string;
    name: string;
    location: string | null;
  } | null;
  // activities that day per traveller; transport and stays are fixed costs
  spendingPerPerson: number;
}

// what the itinerary is built from: the trip's dates and its plan
export interface ItineraryInput {
  startDate: string | null;
  endDate: string | null;
  transports: TransportView[];
  stays: StayView[];
  activities: SpendingView[];
}

// longer trips show only the days that have something planned
const MAX_DAYS = 120;

// "2027-01-15" + 1 -> "2027-01-16" (utc, so no time-zone shifts)
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// whole days from one date to another
function daysBetween(from: string, to: string): number {
  return Math.round(
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) /
      86_400_000,
  );
}

// sort key within a day: check-out, timed things by time, untimed things, then check-in
function slot(entry: ItineraryEntry): [number, string] {
  if (entry.kind === 'check-out' && !entry.startTime) return [0, ''];
  if (entry.kind === 'check-in' && !entry.startTime) return [3, ''];
  return entry.startTime ? [1, entry.startTime] : [2, ''];
}

// flags entries whose times overlap; no end time = a moment at its start
function markOverlaps(entries: ItineraryEntry[]): void {
  const timed = entries.filter((e) => e.startTime);
  for (let i = 0; i < timed.length; i++) {
    for (let j = i + 1; j < timed.length; j++) {
      const a = timed[i];
      const b = timed[j];
      const aEnd = a.endTime ?? a.startTime!;
      const bEnd = b.endTime ?? b.startTime!;
      if (
        a.startTime === b.startTime ||
        (a.startTime! < bEnd && b.startTime! < aEnd)
      ) {
        a.overlaps = true;
        b.overlaps = true;
      }
    }
  }
}

// builds the day-by-day itinerary from the plan (ar-27, ar-28)
export function buildItinerary(input: ItineraryInput): {
  days: ItineraryDay[];
  unscheduled: ItineraryEntry[];
} {
  // entries grouped by date
  const byDate = new Map<string, ItineraryEntry[]>();
  const add = (date: string, entry: ItineraryEntry) => {
    const list = byDate.get(date);
    if (list) list.push(entry);
    else byDate.set(date, [entry]);
  };
  const base = {
    endTime: null,
    mode: null,
    detail: null,
    notes: null,
    perPerson: 0,
    overlaps: false,
    returnLeg: false,
  };

  // transport legs on their departure day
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
    // a round trip adds the way back on its own day
    if (leg.roundTrip && leg.returnDate) {
      add(leg.returnDate, {
        ...base,
        kind: 'transport',
        sourceId: leg.id,
        startTime: leg.returnTime,
        title: `${leg.destination} → ${leg.origin}`,
        mode: leg.mode,
        category: ExpenseCategory.TRANSPORT,
        place: leg.destination,
        detail: leg.operator,
        returnLeg: true,
      });
    }
  }
  // a check-in and a check-out line per stay
  for (const stay of input.stays) {
    const common = {
      ...base,
      sourceId: stay.id,
      category: ExpenseCategory.ACCOMMODATION,
      place: stay.location,
    };
    add(stay.checkIn, {
      ...common,
      startTime: stay.checkInTime,
      kind: 'check-in',
      title: `Check in: ${stay.name}`,
    });
    add(stay.checkOut, {
      ...common,
      startTime: stay.checkOutTime,
      kind: 'check-out',
      title: `Check out: ${stay.name}`,
    });
  }
  // activities on their day; without a day they wait in "unscheduled"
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

  // every day of the trip, plus planned days outside it
  const { startDate, endDate } = input;
  const hasRange = Boolean(
    startDate &&
    endDate &&
    endDate >= startDate &&
    daysBetween(startDate, endDate) < MAX_DAYS,
  );
  const dates = new Set(byDate.keys());
  if (hasRange) {
    for (let date = startDate!; date <= endDate!; date = addDays(date, 1))
      dates.add(date);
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
    // the stay that covers this night, if any
    const outsideTrip = hasRange && (date < startDate! || date > endDate!);
    const stay = input.stays.find(
      (s) => s.checkIn <= date && date < s.checkOut,
    );
    return {
      date,
      dayNumber: outsideTrip ? null : daysBetween(first, date) + 1,
      outsideTrip,
      entries,
      stayTonight: stay
        ? { sourceId: stay.id, name: stay.name, location: stay.location }
        : null,
      spendingPerPerson: entries
        .filter((e) => e.kind === 'activity')
        .reduce((sum, e) => sum + e.perPerson, 0),
    };
  });

  return { days, unscheduled };
}
