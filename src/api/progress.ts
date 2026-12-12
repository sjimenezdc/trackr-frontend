import { deleteJson, getJson, getJsonInLanguage, putJson, type InLanguage } from './client';
import type { operations } from './generated/openapi';
import type {
  BookProgress,
  ContinueItem,
  EpisodeSelection,
  PageSelection,
  SeriesProgress,
} from './types';

type ContinueList = operations['listContinue']['responses']['200']['content']['application/json'];

/**
 * The series the user is watching that have an episode next, and the books they are reading, and
 * the language their titles are in.
 */
export async function listContinue({ signal }: { signal?: AbortSignal } = {}): Promise<
  InLanguage<ContinueItem[]>
> {
  const { data, language } = await getJsonInLanguage<ContinueList>(
    '/v1/me/continue',
    {},
    { signal },
  );
  return { data: data.items, language };
}

const path = (titleId: string) => `/v1/me/progress/${encodeURIComponent(titleId)}`;

/** The episodes of a series the user has watched, the counts, and what is next. */
export function getProgress(titleId: string, signal?: AbortSignal): Promise<SeriesProgress> {
  return getJson<SeriesProgress>(path(titleId), {}, { signal });
}

/** The page the user is on in a book, their edition's pages, and the book's typical count. */
export function getReading(titleId: string, signal?: AbortSignal): Promise<BookProgress> {
  return getJson<BookProgress>(path(titleId), {}, { signal });
}

/**
 * Saves the page the user is on, and their edition's pages if given (left out, the ones saved
 * stay). `currentPage: null` forgets the page.
 */
export function saveReading(titleId: string, selection: PageSelection) {
  return putJson(path(titleId), selection);
}

/**
 * Marks episodes as watched: those named, or the aired ones of a range. Never pass `{}` by
 * accident: it is the whole series.
 */
export function markWatched(titleId: string, selection: EpisodeSelection) {
  return putJson(path(titleId), selection);
}

/** Removes the marks of episodes. `{}` removes those of the whole series: never by accident. */
export function unmarkWatched(titleId: string, selection: EpisodeSelection) {
  return deleteJson(path(titleId), selection);
}
