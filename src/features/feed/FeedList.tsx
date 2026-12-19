import type { FeedItem, FeedList as Feed } from '../../api/types';
import { SIGN_IN_PANEL_ID } from '../../lib/sessionContext';
import { useWords } from '../../lib/words/context';
import button from '../../ui/button.module.css';
import { EmptyState } from '../../ui/EmptyState';
import { ErrorState } from '../../ui/ErrorState';
import panel from '../../ui/panel.module.css';
import { Section } from '../../ui/Section';
import { FeedItemRow, FeedItemRowSkeleton } from './FeedItemRow';
import styles from './FeedList.module.css';

export type FeedState =
  /** `canSignIn` is false if the website has no Google client. */
  | { status: 'signedOut'; canSignIn: boolean }
  | { status: 'loading' }
  | { status: 'error'; message: string; onRetry: () => void }
  /**
   * `language`: what the titles are in (`Content-Language`), if the API said. `today`:
   * 'YYYY-MM-DD' where the reader is.
   */
  | { status: 'ready'; feed: Feed; language: string | null; today: string };

/** New episodes and those coming up, in the series on the user's list. */
export function FeedList({ state }: { state: FeedState }) {
  const words = useWords();
  switch (state.status) {
    case 'signedOut':
      return (
        <EmptyState
          action={
            state.canSignIn && (
              <button type="button" className={button.button} popoverTarget={SIGN_IN_PANEL_ID}>
                {words.account.signIn}
              </button>
            )
          }
        >
          {words.feed.signedOut}
        </EmptyState>
      );
    case 'loading':
      return (
        <ul
          className={`${panel.panel} ${styles.list}`}
          data-testid="feed-skeleton"
          aria-busy="true"
        >
          {[0, 1, 2].map((index) => (
            <FeedItemRowSkeleton key={index} />
          ))}
        </ul>
      );
    case 'error':
      return <ErrorState onRetry={state.onRetry}>{state.message}</ErrorState>;
    case 'ready': {
      const { feed, language, today } = state;
      if (feed.aired.length === 0 && feed.upcoming.length === 0) {
        return <EmptyState>{words.feed.nothing}</EmptyState>;
      }
      return (
        <>
          <Items title={words.feed.aired} items={feed.aired} language={language} today={today} />
          <Items
            title={words.feed.upcoming}
            items={feed.upcoming}
            language={language}
            today={today}
          />
        </>
      );
    }
  }
}

/** A section of items, or nothing if there are none. */
function Items({
  title,
  items,
  language,
  today,
}: {
  title: string;
  items: readonly FeedItem[];
  language: string | null;
  today: string;
}) {
  if (items.length === 0) return null;
  return (
    <Section title={title}>
      <ul className={`${panel.panel} ${styles.list}`}>
        {items.map((item) => (
          <FeedItemRow
            key={`${item.title.id} ${item.airDate} ${item.season}`}
            item={item}
            language={language}
            today={today}
          />
        ))}
      </ul>
    </Section>
  );
}
