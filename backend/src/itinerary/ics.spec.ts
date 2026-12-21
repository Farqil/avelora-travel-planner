import { ExpenseCategory } from '../finance/entities/expense.entity';
import { TransportMode } from '../planning/entities/transport-plan.entity';
import { buildCalendar, escapeText, foldLine } from './ics';
import type { ItineraryDay, ItineraryEntry } from './itinerary.builder';

const entry = (over: Partial<ItineraryEntry>): ItineraryEntry => ({
  kind: 'activity',
  sourceId: 'id',
  startTime: null,
  endTime: null,
  title: 'Title',
  mode: null,
  category: ExpenseCategory.ACTIVITY,
  place: null,
  detail: null,
  notes: null,
  perPerson: 0,
  overlaps: false,
  returnLeg: false,
  ...over,
});
const day = (date: string, entries: ItineraryEntry[]): ItineraryDay => ({
  date,
  dayNumber: 1,
  outsideTrip: false,
  entries,
  stayTonight: null,
  spendingPerPerson: 0,
});

describe('calendar export (.ics)', () => {
  const ics = buildCalendar(
    { title: 'Lombok, 2027' },
    [
      day('2027-01-15', [
        entry({
          kind: 'transport',
          sourceId: 'leg',
          mode: TransportMode.PLANE,
          title: 'Surabaya → Mataram',
          startTime: '07:45',
          place: 'Surabaya',
          detail: 'Lion Air',
        }),
        entry({
          sourceId: 'dinner',
          title: 'Dinner; seafood',
          startTime: '19:00',
          endTime: '21:00',
          notes: 'Book a table\nby the sea',
        }),
        entry({
          kind: 'check-in',
          sourceId: 'villa',
          title: 'Check in: Villa',
        }),
      ]),
      day('2027-01-16', [entry({ sourceId: 'beach', title: 'Beach day' })]),
    ],
    [
      {
        id: 'villa',
        name: 'Villa',
        location: 'Senggigi',
        checkIn: '2027-01-15',
        checkOut: '2027-01-17',
      },
    ],
    new Date('2026-12-21T08:30:00.000Z'),
  );
  const lines = ics.split('\r\n');

  it('is a calendar with CRLF line ends and the trip as its name', () => {
    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    expect(lines).toContain('X-WR-CALNAME:Lombok\\, 2027');
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(ics.replace(/\r\n/g, '')).not.toMatch(/\n/);
  });

  it('writes timed events in floating local time, with an hour when there is no end', () => {
    expect(ics).toContain(
      'UID:transport-leg@avelora\r\nDTSTAMP:20261221T083000Z\r\nDTSTART:20270115T074500\r\nDURATION:PT1H\r\nSUMMARY:Flight: Surabaya → Mataram\r\nLOCATION:Surabaya\r\nDESCRIPTION:Lion Air',
    );
    expect(ics).toContain(
      'DTSTART:20270115T190000\r\nDTEND:20270115T210000\r\nSUMMARY:Dinner\\; seafood',
    );
    expect(ics).toContain('DESCRIPTION:Book a table\\nby the sea');
  });

  it('writes untimed activities and stays as all-day events, and skips check-in lines', () => {
    expect(ics).toContain(
      'DTSTART;VALUE=DATE:20270116\r\nDTEND;VALUE=DATE:20270117\r\nSUMMARY:Beach day',
    );
    expect(ics).toContain(
      'UID:stay-villa@avelora\r\nDTSTAMP:20261221T083000Z\r\nDTSTART;VALUE=DATE:20270115\r\nDTEND;VALUE=DATE:20270117\r\nSUMMARY:Stay: Villa',
    );
    expect(ics).not.toContain('Check in');
    expect(lines.filter((l) => l === 'BEGIN:VEVENT')).toHaveLength(4);
  });

  it('escapes special characters', () => {
    expect(escapeText('a\\b;c,d\ne')).toBe('a\\\\b\\;c\\,d\\ne');
  });

  it('folds long lines at 75 bytes without splitting a character', () => {
    const folded = foldLine(`SUMMARY:${'é'.repeat(80)}`);
    const parts = folded.split('\r\n');
    expect(parts.length).toBeGreaterThan(1);
    for (const part of parts)
      expect(Buffer.byteLength(part)).toBeLessThanOrEqual(75);
    expect(parts.slice(1).every((p) => p.startsWith(' '))).toBe(true);
    expect(parts.map((p, i) => (i ? p.slice(1) : p)).join('')).toBe(
      `SUMMARY:${'é'.repeat(80)}`,
    );
    expect(foldLine('SHORT:line')).toBe('SHORT:line');
  });
});
