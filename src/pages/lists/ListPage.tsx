import { Link, useParams } from 'react-router';
import { ApiError } from '../../api/client';
import { errorMessage } from '../../api/errorMessage';
import { getMyList, listMyLists, removeListItem, setListItem } from '../../api/lists';
import type { ListItem } from '../../api/types';
import { ListHero, ListHeroSkeleton } from '../../features/lists/ListHero';
import { ListItems, ListItemsSkeleton, ListNotice } from '../../features/lists/ListItems';
import { ListRail } from '../../features/lists/ListRail';
import { SIGN_IN_PANEL_ID, useCurrentSession } from '../../lib/sessionContext';
import { useAsync } from '../../lib/useAsync';
import { useMarks } from '../../lib/useMarks';
import { useWords } from '../../lib/words/context';
import button from '../../ui/button.module.css';
import { EmptyState } from '../../ui/EmptyState';
import { ErrorState } from '../../ui/ErrorState';
import { PageTitle } from '../../ui/PageTitle';
import styles from './ListPage.module.css';

/** How many of the user's lists the rail shows before "See all". */
const RAIL_LISTS = 20;

/** `/lists/:listId`: one of the user's own lists (lists.md SL6). */
export function ListPage() {
  const words = useWords();
  const { listId = '' } = useParams();
  const { session, signInOffered } = useCurrentSession();

  if (session.status === 'unknown') {
    return <Skeleton />;
  }
  if (session.status !== 'signedIn') {
    return (
      <>
        <PageTitle>{words.lists.title}</PageTitle>
        {signInOffered ? (
          <EmptyState
            action={
              <button type="button" className={button.button} popoverTarget={SIGN_IN_PANEL_ID}>
                {words.account.signIn}
              </button>
            }
          >
            {words.lists.signedOut}
          </EmptyState>
        ) : (
          <EmptyState>{words.lists.nothingYet}</EmptyState>
        )}
      </>
    );
  }
  return <OneList key={listId} userId={session.user.id} listId={listId} />;
}

function OneList({ userId, listId }: { userId: string; listId: string }) {
  const words = useWords();
  const list = useAsync(`list ${userId} ${listId}`, (signal) => getMyList(listId, signal));
  // Another user's lists never show: the key is the user.
  const rail = useAsync(`rail ${userId}`, (signal) => listMyLists({ limit: RAIL_LISTS, signal }));
  const marks = useMarks(`${userId} ${listId}`);

  if (list.status === 'error') {
    // Another user's list is a 404, as one that doesn't exist (lists.md D19).
    if (isNotFound(list.error)) return <NotFound />;
    return (
      <>
        <PageTitle>{words.lists.title}</PageTitle>
        <ErrorState onRetry={list.retry}>
          {errorMessage(
            list.error,
            { tooMany: words.lists.tooMany, other: words.lists.listFailed },
            words,
          )}
        </ErrorState>
      </>
    );
  }
  if (list.status !== 'success') {
    return <Skeleton />;
  }

  const { data, language } = list.data;
  const items = data.items.filter((item) => !marks.hidden.has(item.title.id));
  const remove = (item: ListItem) => {
    // Its place now, among those still shown, is where Undo puts it back.
    const position = items.indexOf(item) + 1;
    marks.mark(item.title.id, item.title.name, async () => {
      await removeListItem(listId, item.title.id);
      return async () => {
        await setListItem(listId, item.title.id, { position, note: item.note });
      };
    });
  };

  return (
    <div className={styles.split}>
      <div className={styles.rail}>
        {rail.status === 'success' && (
          <ListRail
            lists={rail.data.data.items}
            currentId={listId}
            hasMore={rail.data.data.nextCursor !== null}
          />
        )}
      </div>
      <div className={styles.main}>
        <ListHero list={data} itemCount={items.length} />
        <ListNotice notice={marks.notice} onUndo={marks.undo} />
        {items.length === 0 ? (
          <EmptyState>{words.lists.emptyList}</EmptyState>
        ) : (
          <ListItems
            items={items}
            ranked={data.ranked}
            language={language}
            removing={marks.saving}
            onRemove={remove}
          />
        )}
      </div>
    </div>
  );
}

/** As the not-found page: the same words, and the way Home. */
function NotFound() {
  const { pages } = useWords();
  return (
    <>
      <PageTitle>{pages.notFound}</PageTitle>
      <EmptyState
        action={
          <Link className={button.button} to="/">
            {pages.goHome}
          </Link>
        }
      >
        {pages.notFoundLead}
      </EmptyState>
    </>
  );
}

function Skeleton() {
  return (
    <div data-testid="list-skeleton" aria-busy="true">
      <ListHeroSkeleton />
      <ListItemsSkeleton />
    </div>
  );
}

function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 404 || error.status === 400);
}
