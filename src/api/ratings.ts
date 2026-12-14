import { deleteJson, putJson } from './client';
import type { LibraryEntry, RatingInput } from './types';

const path = (titleId: string) => `/v1/me/ratings/${encodeURIComponent(titleId)}`;

/** Rates a title on the list, replacing its rating and parts; returns the entry. */
export function setRating(titleId: string, input: RatingInput): Promise<LibraryEntry> {
  return putJson<LibraryEntry>(path(titleId), input);
}

/** Removes the rating of a title and of its parts. */
export function clearRating(titleId: string): Promise<void> {
  return deleteJson(path(titleId), undefined);
}
