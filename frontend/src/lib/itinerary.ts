import { CATEGORY_LABEL, cityOf, formatTimeRange, TRANSPORT_MODE_LABEL } from './format';
import type { ItineraryEntry } from './types';

/** "Flight", "Check-in", "Food"... the small label above an itinerary line. */
export function entryKind(entry: ItineraryEntry): string {
  if (entry.kind === 'transport') return entry.mode === 'PLANE' ? 'Flight' : TRANSPORT_MODE_LABEL[entry.mode ?? 'OTHER'];
  if (entry.kind === 'check-in') return 'Check-in';
  if (entry.kind === 'check-out') return 'Check-out';
  return CATEGORY_LABEL[entry.category];
}

/** Transport routes keep only the city names: "Surabaya → Mataram". */
export function entryTitle(entry: ItineraryEntry): string {
  if (entry.kind !== 'transport') return entry.title;
  return entry.title
    .split(' → ')
    .map((part) => cityOf(part))
    .join(' → ');
}

/** Place and operator on one line: "Gili Trawangan", "Surabaya · Lion Air JT-650". */
export function entryLine(entry: ItineraryEntry): string {
  const place = entry.kind === 'transport' && entry.place ? cityOf(entry.place) : entry.place;
  return [place, entry.detail].filter(Boolean).join(' · ');
}

/** "09:00–12:00", "Anytime" for an untimed activity, "—" for a check-in or check-out without a time. */
export function entryTime(entry: ItineraryEntry): string {
  if (!entry.startTime && (entry.kind === 'check-in' || entry.kind === 'check-out')) return '—';
  return formatTimeRange(entry.startTime, entry.endTime);
}

/** The line's heading in the printed document: "Flight: Surabaya → Mataram", "Check in: Villa". */
export function entryHeading(entry: ItineraryEntry): string {
  if (entry.kind === 'check-in' || entry.kind === 'check-out') return entry.title;
  return `${entryKind(entry)}: ${entryTitle(entry)}`;
}

