/** The API's limit. */
export const MAX_QUERY_LENGTH = 200;

/** What is really searched for: no spaces around it, and not longer than the API accepts. */
export function normalizeQuery(text: string): string {
  // By code points, so an emoji is never cut in half.
  return [...text.trim()].slice(0, MAX_QUERY_LENGTH).join('').trim();
}
