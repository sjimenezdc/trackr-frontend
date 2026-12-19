import { Link } from 'react-router';
import { useWords } from '../../lib/words/context';
import { EmptyState } from '../../ui/EmptyState';
import { ErrorState } from '../../ui/ErrorState';
import panel from '../../ui/panel.module.css';
import { Section } from '../../ui/Section';
import { feedItemKey, FeedItemRow, FeedItemRowSkeleton } from './FeedItemRow';
import { FeedCredit, FeedNotice, visible, type FeedState } from './FeedList';
import styles from './FeedList.module.css';

/** How many items Home shows: new ones first, then coming ones (feed.md N-D13). */
export const HOME_ITEMS = 4;

/** The first items of the feed, on Home. Nothing at all for someone signed out. */
export function FeedSection({ state }: { state: FeedState }) {
  const words = useWords();
  if (state.status === 'signedOut') return null;
  const marks = state.status === 'ready' ? state.marks : undefined;
  const items =
    state.status === 'ready'
      ? [...visible(state.feed.aired, marks), ...visible(state.feed.upcoming, marks)].slice(
          0,
          HOME_ITEMS,
        )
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
      ) : (
        <>
          <FeedNotice marks={marks} />
          {items.length === 0 ? (
            <EmptyState>{words.feed.nothing}</EmptyState>
          ) : (
            <>
              <ul className={`${panel.panel} ${styles.list}`}>
                {items.map((item) => (
                  <FeedItemRow
                    key={feedItemKey(item)}
                    item={item}
                    language={state.language}
                    today={state.today}
                    // Only new episodes are marked: those coming haven't aired.
                    onMark={state.feed.aired.includes(item) ? marks?.onMark : undefined}
                    saving={marks?.saving === feedItemKey(item)}
                  />
                ))}
              </ul>
              <FeedCredit items={items} />
            </>
          )}
        </>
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
