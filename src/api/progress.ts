import { deleteJson, getJson, putJson } from './client';
import type { operations } from './generated/openapi';
import type { EpisodeSelection, SeriesContinueItem, SeriesProgress } from './types';

type ContinueList = operations['listContinue']['responses']['200']['content']['application/json'];

/**
 * The series the user is watching that have an episode next, most recent first. The API also
 * lists the books they are reading: they are left out until Continue has cards for them.
 */
export async function listContinue({ signal }: { signal?: AbortSignal } = {}): Promise<
  SeriesContinueItem[]
> {
  const { items } = await getJson<ContinueList>('/v1/me/continue', {}, { signal });
  return items.filter((item): item is SeriesContinueItem => item.kind === 'episodes');
}

const path = (titleId: string) => `/v1/me/progress/${encodeURIComponent(titleId)}`;

/** The episodes of a series the user has watched, the counts, and what is next. */
export function getProgress(titleId: string, signal?: AbortSignal): Promise<SeriesProgress> {
  return getJson<SeriesProgress>(path(titleId), {}, { signal });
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
