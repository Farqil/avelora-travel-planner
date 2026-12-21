import type { ExpenseCategory, PriceLabel, TransportMode, TripRole, TripStatus } from './types';

// labels shown for enum values
export const STATUS_LABEL: Record<TripStatus, string> = {
  DRAFT: 'Draft',
  PLANNING: 'Planning',
  UPCOMING: 'Upcoming',
  ONGOING: 'Ongoing',
  COMPLETED: 'Completed',
};

export const ROLE_LABEL: Record<TripRole, string> = {
  OWNER: 'Owner',
  EDITOR: 'Editor',
  VIEWER: 'Viewer',
};

/** "2026-12-24" -> a date at local midnight (utc could shift the day) */
function toDate(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y!, m! - 1, d!);
}

// formatters are built once: creating them is slow
const dayMonthYear = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const dayMonth = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });

/** "24 Dec 2026" */
export function formatDate(value: string): string {
  return dayMonthYear.format(toDate(value));
}

const weekdayDate = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

/** "Sat 16 Jan 2027", for itinerary day headings */
export function formatDay(value: string): string {
  return weekdayDate.format(toDate(value)).replace(',', '');
}

/** "09:00–12:00", "19:00" or "Anytime" */
export function formatTimeRange(start: string | null, end: string | null): string {
  if (!start) return 'Anytime';
  return end ? `${start}–${end}` : start;
}

/** "24 – 28 Dec 2026", "28 Dec 2026 – 3 Jan 2027" or "From 24 Dec 2026" */
export function formatDateRange(start: string | null, end: string | null): string | null {
  if (!start && !end) return null;
  if (start && !end) return `From ${formatDate(start)}`;
  if (!start && end) return `Until ${formatDate(end)}`;
  const a = toDate(start!);
  const b = toDate(end!);
  if (a.getTime() === b.getTime()) return formatDate(start!);
  if (a.getFullYear() === b.getFullYear()) {
    if (a.getMonth() === b.getMonth()) return `${a.getDate()} – ${dayMonthYear.format(b)}`;
    return `${dayMonth.format(a)} – ${dayMonthYear.format(b)}`;
  }
  return `${dayMonthYear.format(a)} – ${dayMonthYear.format(b)}`;
}

/** "5 days · 4 nights" */
export function formatDuration(start: string | null, end: string | null): string | null {
  if (!start || !end) return null;
  const days = Math.round((toDate(end).getTime() - toDate(start).getTime()) / 86_400_000) + 1;
  const nights = days - 1;
  return `${days} ${days === 1 ? 'day' : 'days'} · ${nights} ${nights === 1 ? 'night' : 'nights'}`;
}

/** whole days from today until the date; negative once it has passed */
export function daysUntil(value: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((toDate(value).getTime() - today.getTime()) / 86_400_000);
}

const rupiahFormat = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });

/** 1500000 -> "Rp 1.500.000" */
export function rupiah(amount: number): string {
  return rupiahFormat.format(amount);
}

export const CATEGORY_LABEL: Record<ExpenseCategory, string> = {
  TRANSPORT: 'Transport',
  ACCOMMODATION: 'Accommodation',
  FOOD: 'Food',
  ACTIVITY: 'Activity',
  SOUVENIR: 'Souvenir',
  OTHER: 'Other',
};

export const TRANSPORT_MODE_LABEL: Record<TransportMode, string> = {
  PLANE: 'Plane',
  TRAIN: 'Train',
  BUS: 'Bus',
  FERRY: 'Ferry',
  CAR: 'Car',
  MOTORBIKE: 'Motorbike',
  OTHER: 'Other',
};

export const PRICE_LABEL: Record<PriceLabel, string> = {
  OWN_QUOTE: 'My own quote',
  INDICATIVE: 'Indicative price',
  SAMPLE: 'Sample price',
  REALTIME: 'Live price',
};

/** today as "yyyy-mm-dd" in local time (not utc) */
export function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** "Mataram, West Nusa Tenggara, Indonesia" -> "Mataram", for short titles */
export function cityOf(label: string): string {
  return label.split(',')[0]!.trim();
}
