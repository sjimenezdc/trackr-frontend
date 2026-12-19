import { Link } from 'react-router';
import { useWords } from '../../lib/words/context';
import { EmptyState } from '../../ui/EmptyState';
import { ErrorState } from '../../ui/ErrorState';
import panel from '../../ui/panel.module.css';
import { Section } from '../../ui/Section';
import { FeedItemRow, FeedItemRowSkeleton } from './FeedItemRow';
import type { FeedState } from './FeedList';
import styles from './FeedList.module.css';

/** How many items Home shows: new ones first, then coming ones (feed.md N-D13). */
export const HOME_ITEMS = 4;

/** The first items of the feed, on Home. Nothing at all for someone signed out. */
export function FeedSection({ state }: { state: FeedState }) {
  const words = useWords();
  if (state.status === 'signedOut') return null;
  const items =
    state.status === 'ready'
      ? [...state.feed.aired, ...state.feed.upcoming].slice(0, HOME_ITEMS)
      : [];
  return (
    <Section title={words.feed.title} action={items.length > 0 ? <SeeAll /> : null}>
      {state.status === 'loading' ? (
        <ul
          className={`${panel.panel} ${styles.list}`}
          data-testid="feed-skeleton"
          aria-busy="true"
        >
          {[0, 1].map((index) => (
            <FeedItemRowSkeleton key={index} />
          ))}
        </ul>
      ) : state.status === 'error' ? (
        <ErrorState onRetry={state.onRetry}>{state.message}</ErrorState>
      ) : items.length === 0 ? (
        <EmptyState>{words.feed.nothing}</EmptyState>
      ) : (
        <ul className={`${panel.panel} ${styles.list}`}>
          {items.map((item) => (
            <FeedItemRow
              key={`${item.title.id} ${item.airDate} ${item.season}`}
              item={item}
              language={state.language}
              today={state.today}
            />
          ))}
        </ul>
      )}
    </Section>
  );
}

function SeeAll() {
  const words = useWords();
  return (
    <Link to="/feed" aria-label={words.feed.seeAllLabel}>
      {words.feed.seeAll}
    </Link>
  );
}
