import { useEffect, useRef, useState } from 'react';
import { errorMessage } from '../../api/errorMessage';
import { listMyLists } from '../../api/lists';
import type { ListSummaryPage } from '../../api/types';
import { ListBanner, ListBannerSkeleton, NewListCard } from '../../features/lists/ListBanner';
import { SIGN_IN_PANEL_ID, useCurrentSession } from '../../lib/sessionContext';
import { useAsync } from '../../lib/useAsync';
import { useWords } from '../../lib/words/context';
import button from '../../ui/button.module.css';
import { EmptyState } from '../../ui/EmptyState';
import { ErrorState } from '../../ui/ErrorState';
import { PageTitle } from '../../ui/PageTitle';
import styles from './ListsPage.module.css';

/** `/lists`: every list of the user, as a grid of banners, a page at a time (lists.md D2). */
export function ListsPage() {
  const words = useWords();
  const { lists } = words;
  const { session, signInOffered } = useCurrentSession();

  if (session.status === 'unknown') {
    return (
      <>
        <PageTitle>{lists.title}</PageTitle>
        <GridSkeleton />
      </>
    );
  }
  if (session.status !== 'signedIn') {
    return (
      <>
        <PageTitle>{lists.title}</PageTitle>
        {signInOffered ? (
          <EmptyState
            action={
              <button type="button" className={button.button} popoverTarget={SIGN_IN_PANEL_ID}>
                {words.account.signIn}
              </button>
            }
          >
            {lists.signedOut}
          </EmptyState>
        ) : (
          <EmptyState>{lists.nothingYet}</EmptyState>
        )}
      </>
    );
  }
  return (
    <>
      <PageTitle>{lists.title}</PageTitle>
      <AllLists userId={session.user.id} />
    </>
  );
}

function AllLists({ userId }: { userId: string }) {
  const words = useWords();
  const { lists } = words;
  const all = useLists(userId);

  if (all.first.status === 'error') {
    return (
      <ErrorState onRetry={all.first.retry}>
        {errorMessage(all.first.error, { tooMany: lists.tooMany, other: lists.failed }, words)}
      </ErrorState>
    );
  }
  if (all.first.status !== 'success') {
    return <GridSkeleton />;
  }
  if (all.items.length === 0) {
    return (
      <>
        <p className={styles.empty}>{lists.empty}</p>
        <ul className={styles.grid}>
          <li>
            <NewListCard first />
          </li>
        </ul>
      </>
    );
  }
  return (
    <>
      <ul className={styles.grid}>
        <li>
          <NewListCard />
        </li>
        {all.items.map((list) => (
          <li key={list.id}>
            <ListBanner list={list} />
          </li>
        ))}
      </ul>
      {all.more === 'error' && (
        <p role="alert" className={styles.moreError}>
          {lists.moreFailed}
        </p>
      )}
      {all.hasMore && (
        <div className={styles.more}>
          <button
            type="button"
            className={button.button}
            disabled={all.more === 'loading'}
            onClick={all.loadMore}
          >
            {all.more === 'loading'
              ? lists.loading
              : all.more === 'error'
                ? words.errors.retry
                : lists.loadMore}
          </button>
        </div>
      )}
    </>
  );
}

function GridSkeleton() {
  return (
    <ul className={styles.grid} data-testid="lists-skeleton" aria-busy="true">
      {[0, 1, 2, 3].map((index) => (
        <li key={index}>
          <ListBannerSkeleton />
        </li>
      ))}
    </ul>
  );
}

interface More {
  /** The user these pages belong to. */
  key: string;
  pages: ListSummaryPage[];
  state: 'idle' | 'loading' | 'error';
}

/** The first page of the user's lists, and those that "Load more" adds to it. */
function useLists(userId: string) {
  // Another user is another list: nothing of the old one is kept.
  const key = `all lists ${userId}`;
  const first = useAsync(key, (signal) => listMyLists({ signal }));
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
      const { data: page } = await listMyLists({ cursor, signal: controller.signal });
      setMore((latest) =>
        latest.key === key ? { key, pages: [...latest.pages, page], state: 'idle' } : latest,
      );
    } catch {
      // Also when it was stopped: then the list is another user's, which this leaves alone.
      setMore((latest) => (latest.key === key ? { ...latest, state: 'error' } : latest));
    }
  };

  return {
    first,
    items: pages.flatMap((page) => page.items),
    hasMore: cursor !== null,
    more: current.state,
    loadMore: () => void loadMore(),
  };
}
