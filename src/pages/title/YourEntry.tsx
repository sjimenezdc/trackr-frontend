import { useState } from 'react';
import { deleteEntry, getEntry, setEntry } from '../../api/entries';
import { ApiError } from '../../api/client';
import { errorMessage } from '../../api/errorMessage';
import { saveReading } from '../../api/progress';
import { clearRating, setRating } from '../../api/ratings';
import type { EntryStatus, LibraryEntry, MediaType, Rating as RatingValue } from '../../api/types';
import { ListStatus, type TrackProgress } from '../../features/title/ListStatus';
import { Rating } from '../../features/title/Rating';
import { isFinished } from '../../lib/entryStatus';
import { useCurrentSession } from '../../lib/sessionContext';
import { useAsync } from '../../lib/useAsync';
import { useWords } from '../../lib/words/context';

interface Props {
  titleId: string;
  /** Decides the words of the buttons that add it. */
  mediaType: MediaType;
  /** False for a series still airing: it can't be completed yet (complete-series.md CS8). */
  canComplete?: boolean;
  /** After it became completed here: the API marked every episode of a series with it. */
  onCompleted?: () => void;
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
  canComplete = true,
  onCompleted = () => {},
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
      canComplete={canComplete}
      onCompleted={onCompleted}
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

interface Rated {
  /** The rating being saved (null: being cleared), shown by the stars until the answer. */
  pending?: RatingValue | null;
  error: string | null;
}

function Entry({
  titleId,
  mediaType,
  canComplete,
  onCompleted,
  version,
  onPageChanged,
  progress,
}: Required<Omit<Props, 'progress'>> & Pick<Props, 'progress'>) {
  const words = useWords();
  const entry_ = words.entry;
  const loaded = useAsync(`${version}`, (signal) => getEntry(titleId, signal));
  const [saved, setSaved] = useState<Saved>({ saving: false, error: null, version });
  const [rated, setRated] = useState<Rated>({ error: null });
  // The status last shown, to ask "How was it?" when it becomes completed here (ratings.md D12).
  const [seen, setSeen] = useState<{ status: EntryStatus | null; prompt: boolean } | null>(null);
  // While it loads again, what was there stays. Kept during the render, as useAsync does.
  const [last, setLast] = useState<{ version: number; entry: LibraryEntry | null } | null>(null);
  if (loaded.status === 'success' && (last?.version !== version || last.entry !== loaded.data)) {
    setLast({ version, entry: loaded.data });
  }

  if (loaded.status === 'error') {
    return (
      <ListStatus
        state="error"
        message={errorMessage(
          loaded.error,
          {
            tooMany: entry_.tooMany,
            other: entry_.loadFailed,
          },
          words,
        )}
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
  const status = entry?.status ?? null;
  if (seen?.status !== status) {
    setSeen({ status, prompt: seen !== null && status === 'completed' });
  }

  // Saves the whole rating, parts included: the API replaces both (ratings.md D3).
  const rate = async (rating: RatingValue | null) => {
    if (!entry) return;
    setRated({ pending: rating, error: null });
    try {
      const next =
        rating === null
          ? (await clearRating(titleId), { ...entry, rating: null })
          : await setRating(titleId, rating);
      setSaved({ ...saved, entry: next, error: null, version });
      setRated({ error: null });
      setSeen({ status, prompt: false });
    } catch (error) {
      setRated({
        error: errorMessage(
          error,
          {
            tooMany: entry_.tooMany,
            other: words.rating.failed,
          },
          words,
        ),
      });
    }
  };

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
        // The menu can't choose the status it shows: it wasn't completed before.
        if (next.status === 'completed') onCompleted();
      }
    } catch (error) {
      setSaved({
        entry,
        version,
        saving: false,
        // Only a series still airing is refused this way (complete-series.md C1).
        error:
          error instanceof ApiError && error.status === 409
            ? entry_.stillAiring
            : errorMessage(
                error,
                {
                  tooMany: entry_.tooMany,
                  other: entry_.changeFailed,
                },
                words,
              ),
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
        error: errorMessage(
          error,
          {
            tooMany: entry_.tooMany,
            other: entry_.undoFailed,
          },
          words,
        ),
      });
      return;
    }
    try {
      let next = await setEntry(titleId, {
        status: removed.status,
        startedOn: removed.startedOn,
        finishedOn: removed.finishedOn,
        notes: removed.notes,
      });
      // Put back, not just completed: no "How was it?".
      setSeen({ status: next.status, prompt: false });
      // Unfinished, a kept rating can't be sent back: the API refuses it (F6).
      if (removed.rating && isFinished(next.status)) {
        try {
          next = await setRating(titleId, removed.rating);
        } catch {
          setSaved({
            entry: next,
            version,
            saving: false,
            error: entry_.ratingNotBack,
          });
          if (hasPage) onPageChanged();
          return;
        }
      }
      setSaved({ entry: next, saving: false, error: null, version });
      // Put back completed, the API marked what was unmarked since.
      if (next.status === 'completed') onCompleted();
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
            ? errorMessage(
                error,
                {
                  tooMany: entry_.tooMany,
                  other: entry_.undoFailed,
                },
                words,
              )
            : entry_.detailsNotBack,
      });
    }
    if (hasPage) onPageChanged();
  };

  const removed = entry === null ? saved.removed : undefined;
  const shown = rated.pending !== undefined ? rated.pending : (entry?.rating ?? null);
  return (
    <>
      <ListStatus
        state="ready"
        status={entry?.status ?? null}
        mediaType={mediaType}
        canComplete={canComplete}
        saving={saved.saving}
        error={saved.error}
        onChange={(status) => void change(status)}
        onUndo={removed && (() => void undo(removed))}
        progress={progress}
      />
      {/* Only a finished title can be rated; a rating kept from before waits (F1, F3). */}
      {entry && isFinished(entry.status) && (
        <Rating
          mediaType={mediaType}
          rating={shown}
          prompt={seen?.status === status && seen.prompt}
          saving={rated.pending !== undefined}
          error={rated.error}
          onRate={(value) => void rate({ value, parts: entry.rating?.parts ?? {} })}
          onRatePart={(part, value) => {
            if (entry.rating) {
              void rate({ ...entry.rating, parts: { ...entry.rating.parts, [part]: value } });
            }
          }}
          onClear={() => void rate(null)}
        />
      )}
    </>
  );
}
