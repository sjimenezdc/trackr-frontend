import { useMemo, useState } from 'react';
import { getMyServices } from '../../api/services';
import { getWatchOptions } from '../../api/watch';
import type { MediaType, WatchOptions } from '../../api/types';
import { useCurrentSession } from '../../lib/sessionContext';
import { useAsync, type Async } from '../../lib/useAsync';
import { useCountry } from '../../lib/useCountry';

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
  /** TMDB's ids of the user's services (P12). Null signed out, until they load, or if they fail. */
  mine: ReadonlySet<number> | null;
}

/**
 * Where the title can be watched, in the country chosen in this browser, else the browser's
 * (P6). Idle for books and manga.
 */
export function useWatchOptions(titleId: string, mediaType: MediaType | null): WatchOptionsLoad {
  const [country, changeCountry] = useCountry();
  const key = mediaType !== null && WATCHED.includes(mediaType) ? `${titleId} ${country}` : null;
  const watch = useAsync(key, (signal) => getWatchOptions(titleId, country, signal));

  // Only to order the panel: without them it is as signed out, so a failure says nothing.
  const { session } = useCurrentSession();
  const yoursKey = key !== null && session.status === 'signedIn' ? session.user.id : null;
  const yours = useAsync(yoursKey, (signal) => getMyServices(signal));
  const yoursData = yours.status === 'success' ? yours.data : null;
  const mine = useMemo(() => (yoursData === null ? null : new Set(yoursData)), [yoursData]);

  // The last answer for this title, kept during the render as useAsync's own state is.
  const [last, setLast] = useState<{ titleId: string; data: WatchOptions } | null>(null);
  if (watch.status === 'success' && last?.data !== watch.data) {
    setLast({ titleId, data: watch.data });
  }

  return {
    watch,
    country,
    changeCountry,
    previous: last?.titleId === titleId ? last.data : null,
    mine,
  };
}
