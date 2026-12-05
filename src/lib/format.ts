/** 166 is "2h 46m". */
export function formatRuntime(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours > 0 && `${hours}h`, rest > 0 && `${rest}m`].filter(Boolean).join(' ');
}

const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });

/** 12400 is "12.4k". */
export function formatCount(count: number): string {
  return compact.format(count).replace('K', 'k');
}

/** Always with one decimal, so that scores can be compared at a glance. */
export function formatScore(score: number): string {
  return score.toFixed(1);
}

// The API's dates have no time and no zone. In UTC, or west of it they would be a day early.
const day = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' });

/** "2008-01-20" is "Jan 20, 2008". */
export function formatDate(date: string): string {
  return day.format(new Date(`${date}T00:00:00Z`));
}

/** The day it is in UTC, as the API counts what has aired: 'YYYY-MM-DD'. */
export function utcDay(time: Date = new Date()): string {
  return time.toISOString().slice(0, 10);
}
