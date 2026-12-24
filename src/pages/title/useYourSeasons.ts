import { useState } from 'react';
import { errorMessage } from '../../api/errorMessage';
import { getProgress, markWatched, unmarkWatched } from '../../api/progress';
import type { EpisodeSelection, SeriesProgress } from '../../api/types';
import type { TrackProgress } from '../../features/title/ListStatus';
import type { Asked, ProgressLoad, SeasonsProgress } from '../../features/title/Seasons';
import { utcDay } from '../../lib/format';
import { useCurrentSession } from '../../lib/sessionContext';
import { useAsync } from '../../lib/useAsync';
import { useWords } from '../../lib/words/context';

/** A change to the episodes watched, and where it was asked from. */
interface Change {
  selection: EpisodeSelection;
  watched: boolean;
  from: 'bar' | 'seasons';
  asked?: Asked;
}

interface Changes {
  /** The series and user these belong to. */
  key: string | null;
  /** Loaded after the last change; replaces what was loaded first. */
  data?: SeriesProgress;
  saving: boolean;
  error: string | null;
  /** Which control asked for the last change: its saving and error show there only. */
  from?: 'bar' | 'seasons';
  /** The last change, to ask for it again: from the seasons, with the control it came from. */
  last?: Change;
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
): {
  progress?: SeasonsProgress;
  /** Signed in to a series whose progress is loading or failed to load. */
  load?: ProgressLoad;
  /** The counts and the next episode, for the tracking bar. */
  tracking?: Extract<TrackProgress, { kind: 'episodes' }>;
  version: number;
  /** Loads it again, after something else changed it: completing the series marks every episode. */
  refresh: () => void;
} {
  const words = useWords();
  const { session } = useCurrentSession();
  const userId = session.status === 'signedIn' ? session.user.id : null;
  const key = userId !== null && isSeries ? `${titleId} ${userId}` : null;
  const loaded = useAsync(key, (signal) => getProgress(titleId, signal));
  const [changes, setChanges] = useState<Changes>({ key, saving: false, error: null, version: 0 });
  // Another user or series starts again; the version only goes up, so nothing is missed.
  const current: Changes =
    changes.key === key ? changes : { key, saving: false, error: null, version: changes.version };

  // What is shown stays until the new answer; if it fails, it stays (it's still mostly right).
  const refresh = () => {
    if (key === null) return;
    // As change does: what comes back belongs to this series, unless another changes meanwhile.
    setChanges(current);
    getProgress(titleId).then(
      (next) =>
        setChanges((latest) => (latest.key === key ? { ...latest, key, data: next } : latest)),
      () => {},
    );
  };

  const data = current.data ?? (loaded.status === 'success' ? loaded.data : undefined);
  if (key === null) return { version: current.version, refresh };
  if (data === undefined) {
    return {
      version: current.version,
      refresh,
      load: { status: loaded.status === 'error' ? 'failed' : 'loading', retry: loaded.retry },
    };
  }

  const change = async (last: Change) => {
    const { selection, watched, from } = last;
    setChanges({ ...current, data, saving: true, error: null, from, last });
    try {
      await (watched ? markWatched : unmarkWatched)(titleId, selection);
      // The API answers 204: what it did, and what it changed with it, is loaded again.
      const next = await getProgress(titleId);
      setChanges((latest) =>
        latest.key === key
          ? { key, data: next, saving: false, error: null, from, last, version: latest.version + 1 }
          : latest,
      );
    } catch (error) {
      setChanges((latest) =>
        latest.key === key
          ? {
              ...latest,
              saving: false,
              error: errorMessage(
                error,
                {
                  tooMany: words.entry.tooMany,
                  // The seasons show Try again beside it.
                  other: from === 'seasons' ? words.title.notSaved : words.entry.progressFailed,
                },
                words,
              ),
              // It may have been saved before the reload failed.
              version: latest.version + 1,
            }
          : latest,
      );
    }
  };

  return {
    version: current.version,
    refresh,
    tracking: {
      kind: 'episodes',
      watchedCount: data.watchedCount,
      airedCount: data.airedCount,
      next: data.next && { season: data.next.season, episode: data.next.episode },
      saving: current.saving && current.from === 'bar',
      error: current.from === 'bar' ? current.error : null,
      onWatched: (season, episode) =>
        void change({ selection: { episodes: [{ season, episode }] }, watched: true, from: 'bar' }),
    },
    progress: {
      watched: new Set(data.watched.map(({ season, episode }) => `${season}x${episode}`)),
      today: utcDay(),
      next: data.next && { season: data.next.season, episode: data.next.episode },
      // Every control waits while anything saves; the error shows where it was asked.
      saving: current.saving,
      error: current.from === 'bar' ? null : current.error,
      asked:
        current.from === 'seasons' && (current.saving || current.error !== null)
          ? (current.last?.asked ?? null)
          : null,
      onRetry: () => {
        if (current.last) void change(current.last);
      },
      onEpisode: (season, episode, watched) =>
        void change({
          selection: { episodes: [{ season, episode }] },
          watched,
          from: 'seasons',
          asked: { kind: 'episode', season, episode, watched },
        }),
      // Up next's ✓, as the bar's, but its saving and error show in the seasons.
      onWatched: (season, episode) =>
        void change({
          selection: { episodes: [{ season, episode }] },
          watched: true,
          from: 'seasons',
          asked: { kind: 'next', season, episode },
        }),
      // A range of one season: never `{}`, which would be the whole series.
      onSeason: (season, watched) =>
        void change({
          selection: { range: { first: { season }, last: { season } } },
          watched,
          from: 'seasons',
          asked: { kind: 'season', season, watched },
        }),
    },
  };
}
