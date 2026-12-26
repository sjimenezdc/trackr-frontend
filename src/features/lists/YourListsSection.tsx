import { Link } from 'react-router';
import type { ListSummary } from '../../api/types';
import { useWords } from '../../lib/words/context';
import { ErrorState } from '../../ui/ErrorState';
import row from '../../ui/row.module.css';
import { Section } from '../../ui/Section';
import { ListBanner, ListBannerSkeleton, NewListCard } from './ListBanner';
import styles from './YourListsSection.module.css';

export type YourListsState =
  /** Signed out, or not known yet: no row (lists.md SL5). */
  | { status: 'hidden' }
  | { status: 'loading' }
  | { status: 'error'; message: string; onRetry: () => void }
  | { status: 'ready'; lists: readonly ListSummary[] };

/** Home's row of the user's lists, the last changed first, then "New list" (lists.md D2). */
export function YourListsSection({ state }: { state: YourListsState }) {
  const { lists } = useWords();
  if (state.status === 'hidden') return null;
  return (
    <Section
      title={lists.yours}
      action={
        state.status === 'ready' && state.lists.length > 0 ? (
          <Link to="/lists" aria-label={lists.seeAllLabel}>
            {lists.seeAll}
          </Link>
        ) : null
      }
    >
      <Content state={state} />
    </Section>
  );
}

function Content({ state }: { state: Exclude<YourListsState, { status: 'hidden' }> }) {
  switch (state.status) {
    case 'loading':
      return (
        <ul
          className={`${row.row} ${styles.banners}`}
          data-testid="lists-skeleton"
          aria-busy="true"
        >
          {[0, 1].map((index) => (
            <li key={index}>
              <ListBannerSkeleton />
            </li>
          ))}
        </ul>
      );
    case 'error':
      return <ErrorState onRetry={state.onRetry}>{state.message}</ErrorState>;
    case 'ready':
      return (
        <ul className={`${row.row} ${styles.banners}`}>
          {state.lists.map((list) => (
            <li key={list.id}>
              <ListBanner list={list} />
            </li>
          ))}
          <li>
            <NewListCard first={state.lists.length === 0} />
          </li>
        </ul>
      );
  }
}
