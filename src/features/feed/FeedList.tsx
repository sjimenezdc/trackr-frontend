import { useEffect, useRef } from 'react';
import type { FeedItem, FeedList as Feed } from '../../api/types';
import { SIGN_IN_PANEL_ID } from '../../lib/sessionContext';
import type { MarksNotice } from '../../lib/useMarks';
import { useWords } from '../../lib/words/context';
import button from '../../ui/button.module.css';
import { EmptyState } from '../../ui/EmptyState';
import { ErrorState } from '../../ui/ErrorState';
import panel from '../../ui/panel.module.css';
import { Section } from '../../ui/Section';
import { feedItemKey, FeedItemRow, FeedItemRowSkeleton } from './FeedItemRow';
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
  | { status: 'ready'; feed: Feed; language: string | null; today: string; marks?: FeedMarks };

/** Marking aired rows as watched, from the page's `useMarks` (feed.md N-D21, N-D22). */
export interface FeedMarks {
  /** Keys (`feedItemKey`) of rows marked here: not shown. */
  hidden: ReadonlySet<string>;
  /** The key of the row being marked. */
  saving: string | null;
  notice: MarksNotice | null;
  onMark: (item: FeedItem, label: string) => void;
  onUndo: () => void;
}

/** The items still to show: those marked here are gone. */
export function visible(items: readonly FeedItem[], marks: FeedMarks | undefined): FeedItem[] {
  return marks ? items.filter((item) => !marks.hidden.has(feedItemKey(item))) : [...items];
}

const JUSTWATCH = 'https://www.justwatch.com';

/** Where the logos come from, as TMDB's terms ask (N-D26). Only when a logo is shown. */
export function FeedCredit({ items }: { items: readonly FeedItem[] }) {
  const words = useWords();
  if (!items.some((item) => item.watchOn?.logoUrl)) return null;
  return (
    <p className={styles.credit}>
      {words.feed.credit}{' '}
      <a href={JUSTWATCH} target="_blank" rel="noopener">
        JustWatch <span className="visually-hidden">{words.feed.newTab}</span>
      </a>
    </p>
  );
}

/**
 * What the last mark did, with Undo, until the next one. Undo takes the focus when a row is marked,
 * as the row and its ✓ are gone; when put back, the focus goes to nothing in particular.
 */
export function FeedNotice({ marks }: { marks: FeedMarks | undefined }) {
  const words = useWords();
  const undo = useRef<HTMLButtonElement>(null);
  const notice = marks?.notice ?? null;
  const marked = notice?.kind === 'marked' && !notice.undoing ? notice.label : null;
  useEffect(() => {
    if (marked !== null) undo.current?.focus();
  }, [marked]);
  return (
    <div className={styles.notice} role="status">
      {notice && (
        <p className={styles.noticeBox}>
          <span>
            {notice.kind === 'failed'
              ? words.feed.markFailed
              : notice.kind === 'undoFailed'
                ? words.feed.undoFailed
                : words.feed.marked(notice.label)}
          </span>
          {notice.kind !== 'failed' && (
            <button
              ref={undo}
              type="button"
              className={styles.undo}
              aria-disabled={notice.undoing || undefined}
              onClick={() => marks?.onUndo()}
            >
              {words.feed.undo}
            </button>
          )}
        </p>
      )}
    </div>
  );
}

/** What is out and what is coming: new episodes of the user's series, and films they plan to watch. */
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
      const { language, today, marks } = state;
      const aired = visible(state.feed.aired, marks);
      const upcoming = visible(state.feed.upcoming, marks);
      return (
        <>
          <FeedNotice marks={marks} />
          {aired.length === 0 && upcoming.length === 0 ? (
            <EmptyState>{words.feed.nothing}</EmptyState>
          ) : (
            <>
              <Items
                title={words.feed.aired}
                items={aired}
                language={language}
                today={today}
                marks={marks}
              />
              <Items
                title={words.feed.upcoming}
                items={upcoming}
                language={language}
                today={today}
              />
              <FeedCredit items={[...aired, ...upcoming]} />
            </>
          )}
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
  marks,
}: {
  title: string;
  items: readonly FeedItem[];
  language: string | null;
  today: string;
  /** Rows here can be marked as watched. */
  marks?: FeedMarks;
}) {
  if (items.length === 0) return null;
  return (
    <Section title={title}>
      <ul className={`${panel.panel} ${styles.list}`}>
        {items.map((item) => (
          <FeedItemRow
            key={feedItemKey(item)}
            item={item}
            language={language}
            today={today}
            onMark={marks?.onMark}
            saving={marks?.saving === feedItemKey(item)}
          />
        ))}
      </ul>
    </Section>
  );
}
