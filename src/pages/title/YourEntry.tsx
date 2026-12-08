import { useState } from 'react';
import { deleteEntry, getEntry, setEntry } from '../../api/entries';
import { errorMessage } from '../../api/errorMessage';
import type { EntryStatus, LibraryEntry, MediaType } from '../../api/types';
import { ListStatus } from '../../features/title/ListStatus';
import { useCurrentSession } from '../../lib/sessionContext';
import { useAsync } from '../../lib/useAsync';

interface Props {
  titleId: string;
  /** Decides the words of the buttons that add it. */
  mediaType: MediaType;
  /** Loads it again when it goes up: marking episodes can change the status. */
  version?: number;
}

/** Where the title is on the signed-in user's list. Nothing for someone signed out. */
export function YourEntry({ titleId, mediaType, version = 0 }: Props) {
  const { session } = useCurrentSession();
  if (session.status !== 'signedIn') return null;
  // Another user, or another title, starts again.
  return (
    <Entry
      key={`${titleId} ${session.user.id}`}
      titleId={titleId}
      mediaType={mediaType}
      version={version}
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
}

function Entry({ titleId, mediaType, version }: Required<Props>) {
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
        setSaved({ entry: null, saving: false, error: null, version });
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
      });
    }
  };

  return (
    <ListStatus
      state="ready"
      status={entry?.status ?? null}
      mediaType={mediaType}
      saving={saved.saving}
      error={saved.error}
      onChange={(status) => void change(status)}
    />
  );
}
