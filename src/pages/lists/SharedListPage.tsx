import { Link, useParams } from 'react-router';
import { ApiError } from '../../api/client';
import { errorMessage } from '../../api/errorMessage';
import { getSharedList } from '../../api/lists';
import { SharedListHero, ListHeroSkeleton } from '../../features/lists/ListHero';
import { ListItemsSkeleton, SharedListItems } from '../../features/lists/ListItems';
import { useCurrentSession } from '../../lib/sessionContext';
import { useAsync } from '../../lib/useAsync';
import { useWords } from '../../lib/words/context';
import button from '../../ui/button.module.css';
import { EmptyState } from '../../ui/EmptyState';
import { ErrorState } from '../../ui/ErrorState';
import { PageTitle } from '../../ui/PageTitle';
import styles from './SharedListPage.module.css';

/**
 * `/l/:token`: a list read by its link, by anyone, signed in or not (lists.md SL10, D4, D5). Kept
 * out of search engines: a link shared is not a page published.
 */
export function SharedListPage() {
  const { token = '' } = useParams();
  const words = useWords();
  const { session } = useCurrentSession();
  const list = useAsync(`shared ${token}`, (signal) => getSharedList(token, signal));

  return (
    <>
      {/* React puts it in the head, and takes it away with the page. */}
      <meta name="robots" content="noindex" />
      {list.status === 'error' ? (
        isNotFound(list.error) ? (
          <>
            <PageTitle>{words.lists.title}</PageTitle>
            <EmptyState
              action={
                <Link className={button.button} to="/">
                  {words.pages.goHome}
                </Link>
              }
            >
              {words.lists.shared.notShared}
            </EmptyState>
          </>
        ) : (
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
        )
      ) : list.status !== 'success' ? (
        <div data-testid="list-skeleton" aria-busy="true">
          <ListHeroSkeleton />
          <ListItemsSkeleton />
        </div>
      ) : (
        <div className={styles.page}>
          <SharedListHero list={list.data.data} />
          <SharedListItems
            items={list.data.data.items}
            ranked={list.data.data.ranked}
            language={list.data.language}
          />
          {/* For a visitor: what this is, and where to make their own. */}
          {session.status === 'signedOut' && (
            <aside className={styles.about}>
              <p>{words.lists.shared.about}</p>
              <Link className={button.button} to="/">
                {words.lists.shared.try}
              </Link>
            </aside>
          )}
        </div>
      )}
    </>
  );
}

/** Unknown and turned off alike (D4). */
function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 404 || error.status === 400);
}
