import { errorMessage } from '../../api/errorMessage';
import { listFeed } from '../../api/feed';
import { FeedList, type FeedState } from '../../features/feed/FeedList';
import { localDay } from '../../lib/format';
import { useCurrentSession } from '../../lib/sessionContext';
import { useAsync } from '../../lib/useAsync';
import { useWords } from '../../lib/words/context';
import { PageTitle } from '../../ui/PageTitle';

export function FeedPage() {
  const words = useWords();
  const { session, signInOffered } = useCurrentSession();
  const userId = session.status === 'signedIn' ? session.user.id : null;
  // Signing out, or another user, starts again: what was loaded is never shown to someone else.
  const feed = useAsync(userId, (signal) => listFeed({ signal }));

  let state: FeedState;
  if (session.status === 'unknown') {
    // Until Trackr says whether there is a session: neither "Sign in" nor an empty list flashes.
    state = { status: 'loading' };
  } else if (userId === null) {
    state = { status: 'signedOut', canSignIn: signInOffered };
  } else if (feed.status === 'success') {
    state = {
      status: 'ready',
      feed: feed.data.data,
      language: feed.data.language,
      today: localDay(),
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
  return (
    <>
      <PageTitle>{words.shell.feed}</PageTitle>
      <FeedList state={state} />
    </>
  );
}
