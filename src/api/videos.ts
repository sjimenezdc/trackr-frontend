import { getJson } from './client';
import type { TitleVideos } from './types';

/** A film, series or anime's trailers and other videos, best first for the reader's language. */
export function getTitleVideos(titleId: string, signal?: AbortSignal): Promise<TitleVideos> {
  return getJson<TitleVideos>(`/v1/titles/${encodeURIComponent(titleId)}/videos`, {}, { signal });
}
