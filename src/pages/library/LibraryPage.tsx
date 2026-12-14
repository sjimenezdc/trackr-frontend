import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { listEntries } from '../../api/entries';
import { errorMessage } from '../../api/errorMessage';
import type { EntryStatus, LibraryPage as Page } from '../../api/types';
import { LibraryGrid, LibraryGridSkeleton } from '../../features/library/LibraryGrid';
import {
  LibraryShelves,
  LibraryShelvesSkeleton,
  type Shelves,
} from '../../features/library/LibraryShelves';
import { ENTRY_STATUSES, isEntryStatus, sortOf, type EntryStatusName } from '../../lib/entryStatus';
import { SIGN_IN_PANEL_ID, useCurrentSession } from '../../lib/sessionContext';
import { languageOf, useAsync } from '../../lib/useAsync';
import button from '../../ui/button.module.css';
import { EmptyState } from '../../ui/EmptyState';
import { ErrorState } from '../../ui/ErrorState';
import { PageTitle } from '../../ui/PageTitle';
import styles from './LibraryPage.module.css';

export function LibraryPage() {
  const { session, signInOffered } = useCurrentSession();
  const [params] = useSearchParams();
  const wanted = params.get('status');
  const status = isEntryStatus(wanted) ? wanted : null;

  if (session.status === 'unknown') {
    return (
      <>
        <PageTitle>Library</PageTitle>
        <LibraryShelvesSkeleton />
      </>
    );
  }

  if (session.status !== 'signedIn') {
    return (
      <>
        <PageTitle>Library</PageTitle>
        {signInOffered ? (
          <EmptyState
            action={
              <button type="button" className={button.button} popoverTarget={SIGN_IN_PANEL_ID}>
                Sign in
              </button>
            }
          >
            Sign in to see your list: what you plan, are watching or reading, and have finished.
          </EmptyState>
        ) : (
          <EmptyState>Nothing here yet. The titles you track will show up here.</EmptyState>
        )}
      </>
    );
  }

  if (status === null) {
    return (
      <>
        <PageTitle>Library</PageTitle>
        <Overview userId={session.user.id} />
      </>
    );
  }

  const name = ENTRY_STATUSES[status];
  return (
    <>
      <Link className={styles.back} to="/library">
        ‹ Library
      </Link>
      <PageTitle tab={`${name} · Library · Trackr`}>{name}</PageTitle>
      <Entries userId={session.user.id} status={status} />
    </>
  );
}

/** Statuses, each with the first titles of its shelf. */
const SHELF_SIZE = 20;

/** All of the list: a shelf per status. */
function Overview({ userId }: { userId: string }) {
  const shelves = useAsync(`shelves ${userId}`, (signal) => listShelves(signal));

  if (shelves.status === 'error') {
    return (
      <ErrorState onRetry={shelves.retry}>
        {errorMessage(shelves.error, {
          tooMany: 'Too many requests.',
          other: 'Your list couldn’t be loaded.',
        })}
      </ErrorState>
    );
  }
  if (shelves.status !== 'success') {
    return <LibraryShelvesSkeleton />;
  }
  if (Object.values(shelves.data.data).every(({ items }) => items.length === 0)) {
    return (
      <EmptyState
        action={
          <Link className={button.button} to="/search">
            Search titles
          </Link>
        }
      >
        Your list is empty. Find a title to add it.
      </EmptyState>
    );
  }
  return <LibraryShelves shelves={shelves.data.data} language={shelves.data.language} />;
}

/** The first page of each status, at once; their language is the first's. */
async function listShelves(
  signal: AbortSignal,
): Promise<{ data: Shelves; language: string | null }> {
  const statuses = Object.keys(ENTRY_STATUSES) as EntryStatusName[];
  const pages = await Promise.all(
    statuses.map((status) =>
      listEntries({ status, sort: sortOf(status), limit: SHELF_SIZE, signal }),
    ),
  );
  return {
    data: Object.fromEntries(
      statuses.map((status, index) => [status, pages[index]!.data]),
    ) as Shelves,
    language: pages[0]?.language ?? null,
  };
}

/** One status: all of it, as a grid, a page at a time. */
function Entries({ userId, status }: { userId: string; status: EntryStatus }) {
  const entries = useEntries(userId, status);

  if (entries.first.status === 'error') {
    return (
      <ErrorState onRetry={entries.first.retry}>
        {errorMessage(entries.first.error, {
          tooMany: 'Too many requests.',
          other: 'Your list couldn’t be loaded.',
        })}
      </ErrorState>
    );
  }
  if (entries.first.status !== 'success') {
    return <LibraryGridSkeleton />;
  }
  if (entries.items.length === 0) {
    return (
      <EmptyState
        action={
          <Link className={button.button} to="/library">
            Show all
          </Link>
        }
      >
        {`Nothing ${ENTRY_STATUSES[status].toLowerCase()} right now.`}
      </EmptyState>
    );
  }
  return (
    <>
      <LibraryGrid items={entries.items} language={entries.language} />
      {entries.more === 'error' && (
        <p role="alert" className={styles.moreError}>
          The rest of your list couldn’t be loaded.
        </p>
      )}
      {entries.hasMore && (
        <div className={styles.more}>
          <button
            type="button"
            className={button.button}
            disabled={entries.more === 'loading'}
            onClick={entries.loadMore}
          >
            {entries.more === 'loading'
              ? 'Loading…'
              : entries.more === 'error'
                ? 'Try again'
                : 'Load more'}
          </button>
        </div>
      )}
    </>
  );
}

interface More {
  /** The list these pages belong to. */
  key: string;
  pages: Page[];
  state: 'idle' | 'loading' | 'error';
}

/** The first page of the list, and those that "Load more" adds to it. */
function useEntries(userId: string, status: EntryStatus) {
  // Another user, or another status, is another list: nothing of the old one is kept.
  const key = `${status} ${userId}`;
  const first = useAsync(key, (signal) => listEntries({ status, sort: sortOf(status), signal }));
  const [more, setMore] = useState<More>({ key, pages: [], state: 'idle' });
  const current: More = more.key === key ? more : { key, pages: [], state: 'idle' };
  const loading = useRef<AbortController | null>(null);

  useEffect(() => () => loading.current?.abort(), [key]);

  const pages = first.status === 'success' ? [first.data.data, ...current.pages] : [];
  const cursor = pages.at(-1)?.nextCursor ?? null;

  const loadMore = async () => {
    // The button can't be pressed while a page loads.
    if (cursor === null) return;
    const controller = new AbortController();
    loading.current = controller;
    setMore({ ...current, state: 'loading' });
    try {
      const { data: page } = await listEntries({
        status,
        sort: sortOf(status),
        cursor,
        signal: controller.signal,
      });
      setMore((latest) =>
        latest.key === key ? { key, pages: [...latest.pages, page], state: 'idle' } : latest,
      );
    } catch {
      // Also when it was stopped: then the list is another one, which this leaves alone.
      setMore((latest) => (latest.key === key ? { ...latest, state: 'error' } : latest));
    }
  };

  return {
    first,
    items: pages.flatMap((page) => page.items),
    // One list is in one language: choosing another loads it all again.
    language: languageOf(first),
    hasMore: cursor !== null,
    more: current.state,
    loadMore: () => void loadMore(),
  };
}
