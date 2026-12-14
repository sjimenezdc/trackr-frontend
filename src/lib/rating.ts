import { en, type Words } from './words/index';

/**
 * Ratings are saved from 1 to 10 and shown as five stars with halves (ratings.md D1): 9 is four
 * and a half stars.
 */

/** "4,5" for 9, "4" for 8, "0,5" for 1: the rating as a number of stars, always with a comma. */
export function ratingNumber(value: number): string {
  return String(value / 2).replace('.', ',');
}

/**
 * The rating after tapping one of the five stars (ratings.md D11): that many stars; the star that
 * is already the last full one takes its half (8 → 7); tapping that half again gives it back.
 */
export function afterTap(value: number | null, star: number): number {
  const full = star * 2;
  return value === full ? full - 1 : full;
}

/** How a star looks for this rating: lit, half lit, or not. */
export function starFill(value: number | null, star: number): 'full' | 'half' | 'empty' {
  if (value !== null && value >= star * 2) return 'full';
  if (value === star * 2 - 1) return 'half';
  return 'empty';
}

/**
 * "4,5 stars", "1 star", "0,5 stars": what a screen reader says for the stars, in `words` (English
 * when not given: callers in areas not yet in the words' language).
 */
export function starsWords(value: number, words: Words = en): string {
  return `${ratingNumber(value)} ${starWord(value, words)}`;
}

/** "star" or "stars", for this rating, in `words`. */
export function starWord(value: number, words: Words = en): string {
  const { star } = words.rating;
  return new Intl.PluralRules(words.language).select(value / 2) === 'one' ? star.one : star.other;
}
