import { addDays, ItineraryDay } from './itinerary.builder';

/**
 * A minimal iCalendar (RFC 5545) writer for the itinerary export (AR-31): one event per transport
 * leg and activity, and one all-day event per stay. Times are "floating" (no time zone): 09:00
 * means 09:00 wherever the traveller is, which is how the plan was written.
 */

export interface CalendarStay {
  id: string;
  name: string;
  location: string | null;
  checkIn: string;
  checkOut: string;
}

const MODE_LABEL: Record<string, string> = {
  PLANE: 'Flight',
  TRAIN: 'Train',
  BUS: 'Bus',
  FERRY: 'Ferry',
  CAR: 'Car',
  MOTORBIKE: 'Motorbike',
  OTHER: 'Transport',
};

/** Escapes text values: backslash, semicolon, comma and new lines. */
export function escapeText(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** Folds a content line at 75 bytes, never inside a UTF-8 character; continuation lines start with a space. */
export function foldLine(line: string): string {
  const parts: string[] = [];
  let current = '';
  let bytes = 0;
  for (const char of line) {
    const size = Buffer.byteLength(char);
    const limit = parts.length === 0 ? 75 : 74; // continuation lines lose a byte to the leading space
    if (bytes + size > limit) {
      parts.push(current);
      current = '';
      bytes = 0;
    }
    current += char;
    bytes += size;
  }
  parts.push(current);
  return parts.join('\r\n ');
}

const compactDate = (date: string) => date.replace(/-/g, '');
const compactTime = (time: string) => `${time.replace(':', '')}00`;

function event(lines: (string | null)[]): string[] {
  return ['BEGIN:VEVENT', ...lines.filter((l): l is string => l !== null), 'END:VEVENT'];
}

export function buildCalendar(
  trip: { title: string },
  days: ItineraryDay[],
  stays: CalendarStay[],
  now: Date = new Date(),
): string {
  const stamp = `DTSTAMP:${now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')}`;
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Avelora//Itinerary//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeText(trip.title)}`,
  ];

  for (const stay of stays) {
    lines.push(
      ...event([
        `UID:stay-${stay.id}@avelora`,
        stamp,
        `DTSTART;VALUE=DATE:${compactDate(stay.checkIn)}`,
        // All-day DTEND is exclusive: the event covers the nights, check-out day not included.
        `DTEND;VALUE=DATE:${compactDate(stay.checkOut)}`,
        `SUMMARY:${escapeText(`Stay: ${stay.name}`)}`,
        stay.location ? `LOCATION:${escapeText(stay.location)}` : null,
        'TRANSP:TRANSPARENT',
      ]),
    );
  }

  for (const day of days) {
    for (const entry of day.entries) {
      if (entry.kind !== 'transport' && entry.kind !== 'activity') continue;
      const summary = entry.kind === 'transport' ? `${MODE_LABEL[entry.mode ?? 'OTHER']}: ${entry.title}` : entry.title;
      const when = entry.startTime
        ? [
            `DTSTART:${compactDate(day.date)}T${compactTime(entry.startTime)}`,
            entry.endTime ? `DTEND:${compactDate(day.date)}T${compactTime(entry.endTime)}` : 'DURATION:PT1H',
          ]
        : [`DTSTART;VALUE=DATE:${compactDate(day.date)}`, `DTEND;VALUE=DATE:${compactDate(addDays(day.date, 1))}`];
      lines.push(
        ...event([
          `UID:${entry.kind}-${entry.sourceId}@avelora`,
          stamp,
          ...when,
          `SUMMARY:${escapeText(summary)}`,
          entry.place ? `LOCATION:${escapeText(entry.place)}` : null,
          entry.detail || entry.notes
            ? `DESCRIPTION:${escapeText([entry.detail, entry.notes].filter(Boolean).join('\n'))}`
            : null,
        ]),
      );
    }
  }

  lines.push('END:VCALENDAR');
  return lines.map(foldLine).join('\r\n') + '\r\n';
}
