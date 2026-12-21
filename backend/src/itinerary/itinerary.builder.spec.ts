import { ExpenseCategory } from '../finance/entities/expense.entity';
import { Pricing } from '../planning/entities/pricing';
import { TransportMode } from '../planning/entities/transport-plan.entity';
import type {
  SpendingView,
  StayView,
  TransportView,
} from '../planning/planning.service';
import { addDays, buildItinerary } from './itinerary.builder';

const leg = (over: Partial<TransportView>) =>
  ({
    id: 'leg',
    mode: TransportMode.PLANE,
    origin: 'Surabaya',
    destination: 'Mataram',
    departureDate: '2027-01-15',
    departureTime: '07:45',
    operator: 'Lion Air',
    notes: null,
    price: 900_000,
    pricing: Pricing.PER_PERSON,
    perPerson: 900_000,
    ...over,
  }) as TransportView;
const stay = (over: Partial<StayView>) =>
  ({
    id: 'villa',
    name: 'Villa',
    location: 'Senggigi',
    checkIn: '2027-01-15',
    checkOut: '2027-01-17',
    checkInTime: null,
    checkOutTime: null,
    ...over,
  }) as StayView;
const activity = (over: Partial<SpendingView>) =>
  ({
    id: 'act',
    category: ExpenseCategory.ACTIVITY,
    title: 'Snorkelling',
    date: '2027-01-16',
    startTime: null,
    endTime: null,
    place: null,
    notes: null,
    price: 0,
    pricing: Pricing.PER_PERSON,
    perPerson: 0,
    ...over,
  }) as SpendingView;

describe('buildItinerary', () => {
  it('lists every day of the trip, numbered, even empty ones', () => {
    const { days } = buildItinerary({
      startDate: '2027-01-15',
      endDate: '2027-01-17',
      transports: [],
      stays: [],
      activities: [],
    });
    expect(days.map((d) => [d.date, d.dayNumber, d.entries.length])).toEqual([
      ['2027-01-15', 1, 0],
      ['2027-01-16', 2, 0],
      ['2027-01-17', 3, 0],
    ]);
  });

  it('puts transport, check-in, check-out and activities on their day, in a sensible order', () => {
    const { days } = buildItinerary({
      startDate: '2027-01-15',
      endDate: '2027-01-17',
      transports: [
        leg({
          id: 'back',
          departureDate: '2027-01-17',
          departureTime: '18:00',
        }),
        leg({}),
      ],
      stays: [stay({})],
      activities: [
        activity({
          id: 'dinner',
          title: 'Dinner',
          date: '2027-01-15',
          startTime: '19:00',
          perPerson: 150_000,
          category: ExpenseCategory.FOOD,
        }),
        activity({ id: 'free', title: 'Beach', date: '2027-01-15' }),
        activity({ id: 'later', date: null }),
      ],
    });
    // day 1: timed things in time order, then untimed activities, then check-in.
    expect(
      days[0].entries.map((e) => [e.kind, e.sourceId, e.startTime]),
    ).toEqual([
      ['transport', 'leg', '07:45'],
      ['activity', 'dinner', '19:00'],
      ['activity', 'free', null],
      ['check-in', 'villa', null],
    ]);
    expect(days[0].entries[0]).toMatchObject({
      title: 'Surabaya → Mataram',
      place: 'Surabaya',
      detail: 'Lion Air',
      perPerson: 900_000,
    });
    // only activities count as spending; the flight is a fixed cost.
    expect(days[0].spendingPerPerson).toBe(150_000);
    expect(days[0].stayTonight).toEqual({
      sourceId: 'villa',
      name: 'Villa',
      location: 'Senggigi',
    });
    // last day: check-out comes first; no stay that night.
    expect(days[2].entries.map((e) => e.kind)).toEqual([
      'check-out',
      'transport',
    ]);
    expect(days[2].stayTonight).toBeNull();
  });

  it('returns activities without a day as unscheduled', () => {
    const { days, unscheduled } = buildItinerary({
      startDate: null,
      endDate: null,
      transports: [],
      stays: [],
      activities: [activity({ id: 'souvenirs', date: null })],
    });
    expect(days).toEqual([]);
    expect(unscheduled.map((e) => e.sourceId)).toEqual(['souvenirs']);
  });

  it('flags overlapping times, including two things at the same moment', () => {
    const { days } = buildItinerary({
      startDate: '2027-01-16',
      endDate: '2027-01-16',
      transports: [
        leg({ departureDate: '2027-01-16', departureTime: '13:00' }),
      ],
      stays: [],
      activities: [
        activity({ id: 'a', startTime: '09:00', endTime: '11:00' }),
        activity({ id: 'b', startTime: '10:30', endTime: '12:00' }),
        activity({ id: 'c', startTime: '12:00', endTime: '12:45' }),
        activity({ id: 'd', startTime: '13:00' }),
      ],
    });
    const flags = Object.fromEntries(
      days[0].entries.map((e) => [e.sourceId, e.overlaps]),
    );
    // a and b overlap; c starts when b ends (no overlap); d and the flight are both at 13:00.
    expect(flags).toEqual({ a: true, b: true, c: false, d: true, leg: true });
  });

  it('adds days outside the trip that have something planned, unnumbered', () => {
    const { days } = buildItinerary({
      startDate: '2027-01-15',
      endDate: '2027-01-15',
      transports: [leg({ departureDate: '2027-01-14' })],
      stays: [],
      activities: [],
    });
    expect(days.map((d) => [d.date, d.dayNumber, d.outsideTrip])).toEqual([
      ['2027-01-14', null, true],
      ['2027-01-15', 1, false],
    ]);
  });

  it('numbers days from the first planned day when the trip has no dates', () => {
    const { days } = buildItinerary({
      startDate: null,
      endDate: null,
      transports: [],
      stays: [],
      activities: [
        activity({ id: 'x', date: '2027-03-01' }),
        activity({ id: 'y', date: '2027-03-03' }),
      ],
    });
    expect(days.map((d) => [d.date, d.dayNumber, d.outsideTrip])).toEqual([
      ['2027-03-01', 1, false],
      ['2027-03-03', 3, false],
    ]);
  });

  it('adds days across month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  });
});
