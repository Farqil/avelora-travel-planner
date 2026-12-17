import type { TripRole, TripStatus } from './types';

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

/** "2026-12-24" -> a Date at local midnight (not UTC, which could shift the day). */
function toDate(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y!, m! - 1, d!);
}

const dayMonthYear = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const dayMonth = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });

export function formatDate(value: string): string {
  return dayMonthYear.format(toDate(value));
}

/** "24 – 28 Dec 2026", "28 Dec 2026 – 3 Jan 2027", or "From 24 Dec 2026". */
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

/** Whole days from today until the date; negative when it has passed. */
export function daysUntil(value: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((toDate(value).getTime() - today.getTime()) / 86_400_000);
}
