import { getWatchOptions } from '../../api/watch';
import type { MediaType, WatchOptions } from '../../api/types';
import { countryFromLanguages } from '../../lib/country';
import { useAsync, type Async } from '../../lib/useAsync';

/** Only films, series and anime can be watched somewhere. */
const WATCHED: readonly MediaType[] = ['movie', 'tv', 'anime'];

/** Where the title can be watched in the browser's country. Idle for books and manga. */
export function useWatchOptions(titleId: string, mediaType: MediaType | null): Async<WatchOptions> {
  const country = countryFromLanguages(navigator.languages);
  const key = mediaType !== null && WATCHED.includes(mediaType) ? `${titleId} ${country}` : null;
  return useAsync(key, (signal) => getWatchOptions(titleId, country, signal));
}
