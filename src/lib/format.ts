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

/** The first `max` names, then how many more: "A, B and 3 more". Empty if there are none. */
export function formatNames(names: readonly string[], max: number): string {
  const shown = names.slice(0, max).join(', ');
  const more = names.length - max;
  return more > 0 ? `${shown} and ${more} more` : shown;
}

/** 605 is "605 pages", 1 is "1 page". */
export function formatPages(pages: number): string {
  return pages === 1 ? '1 page' : `${pages} pages`;
}

/**
 * Where someone is in a book: "Page 120 of 605" with their edition's pages, "Page 120 of about
 * 660" with only the book's typical count, "Page 120" without either, "Reading" without a page.
 */
export function formatReading({
  currentPage,
  pageTotal,
  pageCount,
}: {
  currentPage: number | null;
  pageTotal: number | null;
  pageCount: number | null;
}): string {
  if (currentPage === null) return 'Reading';
  if (pageTotal !== null) return `Page ${currentPage} of ${pageTotal}`;
  if (pageCount !== null) return `Page ${currentPage} of about ${pageCount}`;
  return `Page ${currentPage}`;
}

/**
 * The series a book belongs to: "Book 1 of the Dune series", "Part of the Dune series" without a
 * position. The position as the source writes it ("2.5"). Not "the The Expanse series", nor "the
 * Discworld series series".
 */
export function formatSeries({
  name,
  position,
}: {
  name: string;
  position: string | null;
}): string {
  const series = `${/^the\s/i.test(name) ? '' : 'the '}${name}${/\bseries$/i.test(name) ? '' : ' series'}`;
  return position === null ? `Part of ${series}` : `Book ${position} of ${series}`;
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
