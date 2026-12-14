import { useState } from 'react';
import { ApiError } from '../../api/client';
import { errorMessage } from '../../api/errorMessage';
import { getReading, saveReading } from '../../api/progress';
import type { BookProgress, PageSelection } from '../../api/types';
import type { ReadingProgress } from '../../features/title/ReadingPage';
import { useCurrentSession } from '../../lib/sessionContext';
import { useAsync } from '../../lib/useAsync';
import { useWords } from '../../lib/words/context';

interface Changes {
  /** The book and user these belong to. */
  key: string | null;
  /** Loaded after the last change; replaces what was loaded first. */
  data?: BookProgress;
  saving: boolean;
  error: string | null;
  /** Goes up after each change, so that what it changes elsewhere (the status) loads again. */
  version: number;
}

/**
 * The page the signed-in user is on in a book, and how to change it. Nothing for someone signed
 * out, for what isn't a book, or until it has loaded.
 */
export function useYourReading(
  titleId: string,
  isBook: boolean,
  /** Loads it again when it goes up: removing the book from the list, or putting it back, does. */
  reload = 0,
): { reading?: ReadingProgress; version: number } {
  const words = useWords();
  const { session } = useCurrentSession();
  const userId = session.status === 'signedIn' ? session.user.id : null;
  const key = userId !== null && isBook ? `${titleId} ${userId} ${reload}` : null;
  const loaded = useAsync(key, (signal) => getReading(titleId, signal));
  const [changes, setChanges] = useState<Changes>({ key, saving: false, error: null, version: 0 });
  // Another user, book or reload starts again; the version only goes up, so nothing is missed.
  const current: Changes =
    changes.key === key ? changes : { key, saving: false, error: null, version: changes.version };

  const data = current.data ?? (loaded.status === 'success' ? loaded.data : undefined);
  if (key === null || data === undefined) {
    return { version: current.version };
  }

  const save = async (selection: PageSelection) => {
    setChanges({ ...current, data, saving: true, error: null });
    try {
      await saveReading(titleId, selection);
      // The API answers 204: the page, and the status it may have changed, are loaded again.
      const next = await getReading(titleId);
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
              error:
                error instanceof ApiError && error.status === 422
                  ? words.entry.pageTooFar
                  : errorMessage(
                      error,
                      { tooMany: words.entry.tooMany, other: words.entry.pageFailed },
                      words,
                    ),
              version: latest.version + 1,
            }
          : latest,
      );
    }
  };

  return {
    version: current.version,
    reading: { ...data, saving: current.saving, error: current.error, onSave: (s) => void save(s) },
  };
}
