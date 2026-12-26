import { en, type Words } from './words/index';

// Each format takes the words to say it in (website-language.md W-D4). English when not given:
// callers in areas not yet in the words' language.

const numbers = new Map<string, Intl.NumberFormat>();

/** 1200 is "1200", 12000 is "12,000" in English and "12.000" in Spanish. */
export function formatNumber(value: number, words: Words): string {
  let format = numbers.get(words.language);
  if (!format) {
    format = new Intl.NumberFormat(words.language, { useGrouping: 'min2' });
    numbers.set(words.language, format);
  }
  return format.format(value);
}

/** The form of `forms` the language uses for `count`: "1 page", "2 pages". */
export function formatPlural(
  count: number,
  forms: { one: (count: string) => string; other: (count: string) => string },
  words: Words,
): string {
  const form = new Intl.PluralRules(words.language).select(count) === 'one' ? 'one' : 'other';
  return forms[form](formatNumber(count, words));
}

/** 166 is "2h 46m", "2 h 46 min" in Spanish. */
export function formatRuntime(minutes: number, words: Words = en): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [
    hours > 0 && words.format.hours(formatNumber(hours, words)),
    rest > 0 && words.format.minutes(formatNumber(rest, words)),
  ]
    .filter(Boolean)
    .join(' ');
}

/** 12400 is "12.4k", "12,4 mil" in Spanish. */
export function formatCount(count: number, words: Words = en): string {
  return new Intl.NumberFormat(words.language, { notation: 'compact', maximumFractionDigits: 1 })
    .format(count)
    .replace('K', 'k');
}

/** The first `max` names, then how many more: "A, B and 3 more". Empty if there are none. */
export function formatNames(names: readonly string[], max: number, words: Words = en): string {
  const shown = names.slice(0, max).join(', ');
  const more = names.length - max;
  return more > 0 ? words.format.andMore(shown, formatNumber(more, words)) : shown;
}

/** 605 is "605 pages", 1 is "1 page". */
export function formatPages(pages: number, words: Words = en): string {
  return formatPlural(pages, words.format.pages, words);
}

/**
 * Where someone is in a book: "Page 120 of 605" with their edition's pages, "Page 120 of about
 * 660" with only the book's typical count, "Page 120" without either, "Reading" without a page.
 */
export function formatReading(
  {
    currentPage,
    pageTotal,
    pageCount,
  }: {
    currentPage: number | null;
    pageTotal: number | null;
    pageCount: number | null;
  },
  words: Words = en,
): string {
  const { format } = words;
  if (currentPage === null) return format.reading;
  const page = formatNumber(currentPage, words);
  if (pageTotal !== null) return format.pageOf(page, formatNumber(pageTotal, words));
  if (pageCount !== null) return format.pageOfAbout(page, formatNumber(pageCount, words));
  return format.page(page);
}

/**
 * The series a book belongs to: "Book 1 of the Dune series", "Part of the Dune series" without a
 * position. The position as the source writes it ("2.5"). Not "the Discworld series series".
 */
export function formatSeries(
  { name, position }: { name: string; position: string | null },
  words: Words = en,
): string {
  return words.format.series(name, position);
}

const scores = new Map<string, Intl.NumberFormat>();

/** Always with one decimal, so that scores can be compared at a glance: "8.6", "8,6". */
export function formatScore(score: number, words: Words = en): string {
  let format = scores.get(words.language);
  if (!format) {
    format = new Intl.NumberFormat(words.language, {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
    scores.set(words.language, format);
  }
  return format.format(score);
}

/** "2008-01-20" is "Jan 20, 2008", "20 ene 2008" in Spanish. */
export function formatDate(date: string, words: Words = en): string {
  // The API's dates have no time and no zone. In UTC, or west of it they would be a day early.
  return new Intl.DateTimeFormat(words.language, { dateStyle: 'medium', timeZone: 'UTC' }).format(
    new Date(`${date}T00:00:00Z`),
  );
}

/** A moment as month and year: "Oct 2026", "oct 2026" in Spanish. In UTC, as the API's. */
export function formatMonth(moment: string, words: Words = en): string {
  return new Intl.DateTimeFormat(words.language, {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(moment));
}

const languageNames = new Map<string, Intl.DisplayNames>();

/**
 * A language's name in the words' language, as it is said in a sentence: "en" is "English", and
 * "inglés" in Spanish. Null for a code the browser can't name.
 */
export function formatLanguage(code: string, words: Words = en): string | null {
  let names = languageNames.get(words.language);
  if (!names) {
    names = new Intl.DisplayNames([words.language], { type: 'language', fallback: 'none' });
    languageNames.set(words.language, names);
  }
  try {
    return names.of(code) ?? null;
  } catch {
    // Not a language code at all.
    return null;
  }
}

/** The day it is in UTC, as the API counts what has aired: 'YYYY-MM-DD'. */
export function utcDay(time: Date = new Date()): string {
  return time.toISOString().slice(0, 10);
}

/** The day it is where the browser is: 'YYYY-MM-DD'. */
export function localDay(time: Date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${time.getFullYear()}-${pad(time.getMonth() + 1)}-${pad(time.getDate())}`;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * A date near `today` (both 'YYYY-MM-DD'), as the feed says it (feed.md N-D11): "Today",
 * "Yesterday", "Tomorrow"; the weekday within six days either way ("Thursday", "jueves"); else a
 * short date ("Jan 15", "15 ene").
 */
export function formatDay(date: string, today: string, words: Words = en): string {
  const days = Math.round(
    (Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / DAY_MS,
  );
  if (days === 0) return words.format.today;
  if (days === -1) return words.format.yesterday;
  if (days === 1) return words.format.tomorrow;
  // In UTC, as the dates have no zone: elsewhere they could fall on the day before.
  const options: Intl.DateTimeFormatOptions =
    Math.abs(days) <= 6 ? { weekday: 'long' } : { day: 'numeric', month: 'short' };
  return new Intl.DateTimeFormat(words.language, { ...options, timeZone: 'UTC' }).format(
    new Date(`${date}T00:00:00Z`),
  );
}

const rtf = new Map<string, Intl.RelativeTimeFormat>();

/**
 * How long ago a moment was, by whole days, as said in a sentence: "today", "yesterday", "3 days
 * ago", "2 months ago", "last year"; "hoy", "ayer", "hace 3 días" in Spanish.
 */
export function formatAgo(moment: string, now: Date = new Date(), words: Words = en): string {
  let format = rtf.get(words.language);
  if (!format) {
    format = new Intl.RelativeTimeFormat(words.language, { numeric: 'auto' });
    rtf.set(words.language, format);
  }
  // Days as the calendar counts them where the browser is: yesterday evening is "yesterday".
  const days = Math.round(
    (Date.parse(localDay(now)) - Date.parse(localDay(new Date(moment)))) / DAY_MS,
  );
  if (days < 30) return format.format(-Math.max(days, 0), 'day');
  if (days < 365) return format.format(-Math.floor(days / 30), 'month');
  return format.format(-Math.floor(days / 365), 'year');
}
