import { CATEGORY_LABEL, cityOf, formatTimeRange, TRANSPORT_MODE_LABEL } from './format';
import type { ItineraryEntry } from './types';

/** "flight", "check-in", "food"... the small label above an itinerary line. */
export function entryKind(entry: ItineraryEntry): string {
  if (entry.kind === 'transport') return entry.mode === 'PLANE' ? 'Flight' : TRANSPORT_MODE_LABEL[entry.mode ?? 'OTHER'];
  if (entry.kind === 'check-in') return 'Check-in';
  if (entry.kind === 'check-out') return 'Check-out';
  return CATEGORY_LABEL[entry.category];
}

/** transport routes keep only the city names: "surabaya → mataram". */
export function entryTitle(entry: ItineraryEntry): string {
  if (entry.kind !== 'transport') return entry.title;
  return entry.title
    .split(' → ')
    .map((part) => cityOf(part))
    .join(' → ');
}

/** place and operator on one line: "gili trawangan", "surabaya · lion air jt-650". */
export function entryLine(entry: ItineraryEntry): string {
  const place = entry.kind === 'transport' && entry.place ? cityOf(entry.place) : entry.place;
  return [place, entry.detail].filter(Boolean).join(' · ');
}

/** "09:00–12:00", "anytime", or "—" for an untimed check-in/out */
export function entryTime(entry: ItineraryEntry): string {
  if (!entry.startTime && (entry.kind === 'check-in' || entry.kind === 'check-out')) return '—';
  return formatTimeRange(entry.startTime, entry.endTime);
}

/** the printed heading: "flight: surabaya → mataram" */
export function entryHeading(entry: ItineraryEntry): string {
  if (entry.kind === 'check-in' || entry.kind === 'check-out') return entry.title;
  return `${entryKind(entry)}: ${entryTitle(entry)}`;
}

