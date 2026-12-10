import { useState } from 'react';
import { getWatchOptions } from '../../api/watch';
import type { MediaType, WatchOptions } from '../../api/types';
import { chooseCountry, readCountry, saveCountry } from '../../lib/country';
import { useAsync, type Async } from '../../lib/useAsync';

/** Only films, series and anime can be watched somewhere. */
const WATCHED: readonly MediaType[] = ['movie', 'tv', 'anime'];

export interface WatchOptionsLoad {
  watch: Async<WatchOptions>;
  /** The country it is loaded for. */
  country: string;
  /** Loads it for another country, and remembers that country in this browser. */
  changeCountry: (country: string) => void;
  /** The title's last answer, for any country: shown while another country loads. */
  previous: WatchOptions | null;
}

/**
 * Where the title can be watched, in the country chosen in this browser, else the browser's
 * (P6). Idle for books and manga.
 */
export function useWatchOptions(titleId: string, mediaType: MediaType | null): WatchOptionsLoad {
  const [country, setCountry] = useState(() =>
    chooseCountry(readCountry(localStorage), navigator.languages),
  );
  const key = mediaType !== null && WATCHED.includes(mediaType) ? `${titleId} ${country}` : null;
  const watch = useAsync(key, (signal) => getWatchOptions(titleId, country, signal));

  // The last answer for this title, kept during the render as useAsync's own state is.
  const [last, setLast] = useState<{ titleId: string; data: WatchOptions } | null>(null);
  if (watch.status === 'success' && last?.data !== watch.data) {
    setLast({ titleId, data: watch.data });
  }

  return {
    watch,
    country,
    changeCountry(next) {
      saveCountry(localStorage, next);
      setCountry(next);
    },
    previous: last?.titleId === titleId ? last.data : null,
  };
}
