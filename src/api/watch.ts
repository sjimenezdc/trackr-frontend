import { getJson } from './client';
import type { WatchOptions } from './types';

/** Where a film, series or anime can be watched in a country (`ES`). Empty lists for a book. */
export function getWatchOptions(
  titleId: string,
  country: string,
  signal?: AbortSignal,
): Promise<WatchOptions> {
  return getJson<WatchOptions>(
    `/v1/titles/${encodeURIComponent(titleId)}/watch`,
    { country },
    { signal },
  );
}
