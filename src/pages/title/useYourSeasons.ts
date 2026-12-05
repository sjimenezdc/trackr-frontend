import { useState } from 'react';
import { errorMessage } from '../../api/errorMessage';
import { getProgress, markWatched, unmarkWatched } from '../../api/progress';
import type { EpisodeSelection, SeriesProgress } from '../../api/types';
import type { SeasonsProgress } from '../../features/title/Seasons';
import { utcDay } from '../../lib/format';
import { useCurrentSession } from '../../lib/sessionContext';
import { useAsync } from '../../lib/useAsync';

interface Changes {
  /** The series and user these belong to. */
  key: string | null;
  /** Loaded after the last change; replaces what was loaded first. */
  data?: SeriesProgress;
  saving: boolean;
  error: string | null;
  /** Goes up after each change, so that what it changes elsewhere (the status) loads again. */
  version: number;
}

/**
 * The signed-in user's progress in a series, and how to change it. No progress for someone
 * signed out, for what isn't a series, or until it has loaded.
 */
export function useYourSeasons(
  titleId: string,
  isSeries: boolean,
): { progress?: SeasonsProgress; version: number } {
  const { session } = useCurrentSession();
  const token = session.status === 'signedIn' ? session.token : null;
  const key = token !== null && isSeries ? `${titleId} ${token}` : null;
  const loaded = useAsync(key, (signal) => getProgress(token!, titleId, signal));
  const [changes, setChanges] = useState<Changes>({ key, saving: false, error: null, version: 0 });
  // Another user or series starts again; the version only goes up, so nothing is missed.
  const current: Changes =
    changes.key === key ? changes : { key, saving: false, error: null, version: changes.version };

  const data = current.data ?? (loaded.status === 'success' ? loaded.data : undefined);
  if (token === null || key === null || data === undefined) {
    return { version: current.version };
  }

  const change = async (selection: EpisodeSelection, watched: boolean) => {
    setChanges({ ...current, data, saving: true, error: null });
    try {
      await (watched ? markWatched : unmarkWatched)(token, titleId, selection);
      // The API answers 204: what it did, and what it changed with it, is loaded again.
      const next = await getProgress(token, titleId);
      setChanges((latest) =>
        latest.key === key
          ? { key, data: next, saving: false, error: null, version: latest.version + 1 }
          : latest,
      );
    } catch (error) {
      setChanges((latest) =>
        latest.key === key
          ? {
              ...latest,
              saving: false,
              error: errorMessage(error, {
                tooMany: 'Too many requests.',
                other: 'Your progress couldn’t be saved. Try again.',
              }),
              // It may have been saved before the reload failed.
              version: latest.version + 1,
            }
          : latest,
      );
    }
  };

  return {
    version: current.version,
    progress: {
      watched: new Set(data.watched.map(({ season, episode }) => `${season}x${episode}`)),
      today: utcDay(),
      saving: current.saving,
      error: current.error,
      onEpisode: (season, episode, watched) =>
        void change({ episodes: [{ season, episode }] }, watched),
      // A range of one season: never `{}`, which would be the whole series.
      onSeason: (season, watched) =>
        void change({ range: { first: { season }, last: { season } } }, watched),
    },
  };
}
