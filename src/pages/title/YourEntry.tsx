import { useState } from 'react';
import { deleteEntry, getEntry, setEntry } from '../../api/entries';
import { errorMessage } from '../../api/errorMessage';
import type { EntryStatus, LibraryEntry } from '../../api/types';
import { ListStatus } from '../../features/title/ListStatus';
import { useCurrentSession } from '../../lib/sessionContext';
import { useAsync } from '../../lib/useAsync';

/** Where the title is on the signed-in user's list. Nothing for someone signed out. */
export function YourEntry({ titleId }: { titleId: string }) {
  const { session } = useCurrentSession();
  if (session.status !== 'signedIn') return null;
  // Another user, or another title, starts again.
  return <Entry key={`${titleId} ${session.token}`} titleId={titleId} token={session.token} />;
}

interface Saved {
  /** What the API answered to the last change, which replaces what was loaded. */
  entry?: LibraryEntry | null;
  saving: boolean;
  error: string | null;
}

function Entry({ titleId, token }: { titleId: string; token: string }) {
  const loaded = useAsync(titleId, (signal) => getEntry(token, titleId, signal));
  const [saved, setSaved] = useState<Saved>({ saving: false, error: null });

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
  if (loaded.status !== 'success') {
    return <ListStatus state="loading" />;
  }
  const entry = saved.entry === undefined ? loaded.data : saved.entry;

  const change = async (status: EntryStatus | null) => {
    setSaved({ entry, saving: true, error: null });
    try {
      if (status === null) {
        await deleteEntry(token, titleId);
        setSaved({ entry: null, saving: false, error: null });
      } else {
        // PUT replaces the entry: what it has besides the status is sent back as it is.
        const next = await setEntry(token, titleId, {
          status,
          startedOn: entry?.startedOn ?? null,
          finishedOn: entry?.finishedOn ?? null,
          notes: entry?.notes ?? null,
        });
        setSaved({ entry: next, saving: false, error: null });
      }
    } catch (error) {
      setSaved({
        entry,
        saving: false,
        error: errorMessage(error, {
          tooMany: 'Too many requests.',
          other: 'Your list couldn’t be changed. Try again.',
        }),
      });
    }
  };

  return (
    <ListStatus
      state="ready"
      status={entry?.status ?? null}
      saving={saved.saving}
      error={saved.error}
      onChange={(status) => void change(status)}
    />
  );
}
