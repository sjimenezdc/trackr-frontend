import { useState } from 'react';
import { deleteEntry, getEntry, setEntry } from '../../api/entries';
import { errorMessage } from '../../api/errorMessage';
import { saveReading } from '../../api/progress';
import type { EntryStatus, LibraryEntry, MediaType } from '../../api/types';
import { ListStatus, type TrackProgress } from '../../features/title/ListStatus';
import { useCurrentSession } from '../../lib/sessionContext';
import { useAsync } from '../../lib/useAsync';

interface Props {
  titleId: string;
  /** Decides the words of the buttons that add it. */
  mediaType: MediaType;
  /** Loads it again when it goes up: marking episodes can change the status. */
  version?: number;
  /** After it is removed or put back: that removes or restores a book's page too. */
  onPageChanged?: () => void;
  /** How far the user is, shown in the bar once it has loaded. */
  progress?: TrackProgress;
}

/** Where the title is on the signed-in user's list. Nothing for someone signed out. */
export function YourEntry({
  titleId,
  mediaType,
  version = 0,
  onPageChanged = () => {},
  progress,
}: Props) {
  const { session } = useCurrentSession();
  if (session.status !== 'signedIn') return null;
  // Another user, or another title, starts again.
  return (
    <Entry
      key={`${titleId} ${session.user.id}`}
      titleId={titleId}
      mediaType={mediaType}
      version={version}
      onPageChanged={onPageChanged}
      progress={progress}
    />
  );
}

interface Saved {
  /** What the API answered to the last change, which replaces what was loaded. */
  entry?: LibraryEntry | null;
  /** The version it was saved in: a newer load replaces it. */
  version: number;
  saving: boolean;
  error: string | null;
  /** What "Stop tracking" removed, which Undo puts back. Forgotten once the title is added again. */
  removed?: LibraryEntry;
}

function Entry({
  titleId,
  mediaType,
  version,
  onPageChanged,
  progress,
}: Required<Omit<Props, 'progress'>> & Pick<Props, 'progress'>) {
  const loaded = useAsync(`${version}`, (signal) => getEntry(titleId, signal));
  const [saved, setSaved] = useState<Saved>({ saving: false, error: null, version });
  // While it loads again, what was there stays. Kept during the render, as useAsync does.
  const [last, setLast] = useState<{ version: number; entry: LibraryEntry | null } | null>(null);
  if (loaded.status === 'success' && (last?.version !== version || last.entry !== loaded.data)) {
    setLast({ version, entry: loaded.data });
  }

  if (loaded.status === 'error') {
    return (
      <ListStatus
        state="error"
        message={errorMessage(loaded.error, {
          tooMany: 'Too many requests.',
          other: 'Where it is on your list couldn’t be loaded.',
        })}
        onRetry={loaded.retry}
      />
    );
  }
  const known = loaded.status === 'success' ? loaded.data : last?.entry;
  if (known === undefined) {
    return <ListStatus state="loading" />;
  }
  // A change made here counts until the status is loaded again.
  const entry =
    saved.entry === undefined || (last !== null && last.version > saved.version)
      ? known
      : saved.entry;

  const change = async (status: EntryStatus | null) => {
    setSaved({ entry, saving: true, error: null, version });
    try {
      if (status === null) {
        await deleteEntry(titleId);
        setSaved({ entry: null, saving: false, error: null, version, removed: entry ?? undefined });
        onPageChanged();
      } else {
        // PUT replaces the entry: what it has besides the status is sent back as it is.
        const next = await setEntry(titleId, {
          status,
          startedOn: entry?.startedOn ?? null,
          finishedOn: entry?.finishedOn ?? null,
          notes: entry?.notes ?? null,
        });
        setSaved({ entry: next, saving: false, error: null, version });
      }
    } catch (error) {
      setSaved({
        entry,
        version,
        saving: false,
        error: errorMessage(error, {
          tooMany: 'Too many requests.',
          other: 'Your list couldn’t be changed. Try again.',
        }),
        removed: saved.removed,
      });
    }
  };

  // Saving a page sets a book's status and saving the entry keeps the page: the page goes first.
  const undo = async (removed: LibraryEntry) => {
    setSaved({ ...saved, entry: null, saving: true, error: null, version });
    const { currentPage, pageTotal } = removed;
    const hasPage = currentPage !== null || pageTotal !== null;
    try {
      if (hasPage) await saveReading(titleId, { currentPage, pageTotal });
    } catch (error) {
      setSaved({
        entry: null,
        version,
        saving: false,
        removed,
        error: errorMessage(error, {
          tooMany: 'Too many requests.',
          other: 'It couldn’t be put back. Try again.',
        }),
      });
      return;
    }
    try {
      const next = await setEntry(titleId, {
        status: removed.status,
        startedOn: removed.startedOn,
        finishedOn: removed.finishedOn,
        notes: removed.notes,
      });
      setSaved({ entry: next, saving: false, error: null, version });
    } catch (error) {
      // The page put the book back on the list, as it does: what it is now is loaded again.
      const now = await getEntry(titleId).catch(() => null);
      setSaved({
        entry: now,
        version,
        saving: false,
        removed: now === null ? removed : undefined,
        error:
          now === null
            ? errorMessage(error, {
                tooMany: 'Too many requests.',
                other: 'It couldn’t be put back. Try again.',
              })
            : 'Its status, dates and notes couldn’t be put back.',
      });
    }
    if (hasPage) onPageChanged();
  };

  const removed = entry === null ? saved.removed : undefined;
  return (
    <ListStatus
      state="ready"
      status={entry?.status ?? null}
      mediaType={mediaType}
      saving={saved.saving}
      error={saved.error}
      onChange={(status) => void change(status)}
      onUndo={removed && (() => void undo(removed))}
      progress={progress}
    />
  );
}
