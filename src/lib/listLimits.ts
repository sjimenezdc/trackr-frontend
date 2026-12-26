/** The most characters a list's name can have, trimmed, as the API counts them (lists.md D7). */
export const MAX_LIST_NAME = 80;

/** The most characters a list's description can have (lists.md D7). */
export const MAX_LIST_DESCRIPTION = 1000;

/**
 * How many characters the API counts in `text`: code points, so an emoji is one, after trimming,
 * as it trims before it checks.
 */
export function characterCount(text: string): number {
  return [...text.trim()].length;
}

/** The most characters a note on a title of a list can have (lists.md D7). */
export const MAX_LIST_NOTE = 500;
