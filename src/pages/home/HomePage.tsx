import { errorMessage } from '../../api/errorMessage';
import { listFeed, markFeedItem } from '../../api/feed';
import { listMyLists } from '../../api/lists';
import type { InLanguage } from '../../api/client';
import { listContinue } from '../../api/progress';
import type { ContinueItem } from '../../api/types';
import { ContinueSection, type ContinueState } from '../../features/continue/ContinueSection';
import { feedItemKey } from '../../features/feed/FeedItemRow';
import type { FeedState } from '../../features/feed/FeedList';
import { FeedSection } from '../../features/feed/FeedSection';
import { YourListsSection, type YourListsState } from '../../features/lists/YourListsSection';
import { SearchLink } from '../../features/search/SearchLink';
import { localDay } from '../../lib/format';
import { useCurrentSession } from '../../lib/sessionContext';
import { useAsync, type Async } from '../../lib/useAsync';
import { useCountry } from '../../lib/useCountry';
import { useMarks } from '../../lib/useMarks';
import { useWords } from '../../lib/words/context';
import { PageTitle } from '../../ui/PageTitle';

export function HomePage() {
  const { shell } = useWords();
  const { session } = useCurrentSession();
  const userId = session.status === 'signedIn' ? session.user.id : null;
  // Signing out, or another user, starts again: what was loaded is never shown to someone else.
  const items = useAsync(userId, (signal) => listContinue({ signal }));
  return (
    <>
      <PageTitle tab="Trackr" hidden>
        {shell.home}
      </PageTitle>
      <SearchLink />
      <Continue items={items} />
      <YourLists />
      {/* A ✓ in the feed changes what is next: Continue loads again, showing what it has meanwhile. */}
      <Feed onWatched={items.refresh} />
    </>
  );
}

function Continue({ items }: { items: Async<InLanguage<ContinueItem[]>> }) {
  const words = useWords();
  const { session, signInOffered } = useCurrentSession();
  const userId = session.status === 'signedIn' ? session.user.id : null;

  let state: ContinueState;
  if (session.status === 'unknown') {
    // Until Trackr says whether there is a session: neither "Sign in" nor an empty row flashes.
    state = { status: 'loading' };
  } else if (userId === null) {
    state = { status: 'signedOut', canSignIn: signInOffered };
  } else if (items.status === 'success') {
    state = { status: 'ready', items: items.data.data, language: items.data.language };
  } else if (items.status === 'error') {
    state = {
      status: 'error',
      message: errorMessage(
        items.error,
        { tooMany: words.continue.tooMany, other: words.continue.failed },
        words,
      ),
      onRetry: items.retry,
    };
  } else {
    state = { status: 'loading' };
  }
  return <ContinueSection state={state} />;
}

/** How many lists Home shows before "See all" (lists.md D2). */
const HOME_LISTS = 10;

/** The user's last changed lists; no row unless someone is known to be signed in (lists.md SL5). */
function YourLists() {
  const words = useWords();
  const { session } = useCurrentSession();
  const userId = session.status === 'signedIn' ? session.user.id : null;
  // As Continue: another user starts again.
  const lists = useAsync(userId && `lists ${userId}`, (signal) =>
    listMyLists({ limit: HOME_LISTS, signal }),
  );

  let state: YourListsState;
  if (userId === null) {
    state = { status: 'hidden' };
  } else if (lists.status === 'success') {
    state = { status: 'ready', lists: lists.data.data.items };
  } else if (lists.status === 'error') {
    state = {
      status: 'error',
      message: errorMessage(
        lists.error,
        { tooMany: words.lists.tooMany, other: words.lists.failed },
        words,
      ),
      onRetry: lists.retry,
    };
  } else {
    state = { status: 'loading' };
  }
  return <YourListsSection state={state} />;
}

/** The first items of the feed; nothing until someone is known to be signed in (feed.md N-D13). */
function Feed({ onWatched }: { onWatched: () => void }) {
  const words = useWords();
  const { session } = useCurrentSession();
  const userId = session.status === 'signedIn' ? session.user.id : null;
  const [country] = useCountry();
  // As Continue: another user starts again.
  const feed = useAsync(userId && `${userId} ${country}`, (signal) =>
    listFeed({ signal, country }),
  );
  const marks = useMarks(userId);

  let state: FeedState;
  if (userId === null) {
    state = { status: 'signedOut', canSignIn: false };
  } else if (feed.status === 'success') {
    state = {
      status: 'ready',
      feed: feed.data.data,
      language: feed.data.language,
      today: localDay(),
      marks: {
        ...marks,
        onMark: (item, label) =>
          marks.mark(feedItemKey(item), label, async () => {
            const undo = await markFeedItem(item);
            onWatched();
            return async () => {
              await undo();
              onWatched();
            };
          }),
        onUndo: marks.undo,
      },
    };
  } else if (feed.status === 'error') {
    state = {
      status: 'error',
      message: errorMessage(
        feed.error,
        { tooMany: words.feed.tooMany, other: words.feed.failed },
        words,
      ),
      onRetry: feed.retry,
    };
  } else {
    state = { status: 'loading' };
  }
  return <FeedSection state={state} />;
}
