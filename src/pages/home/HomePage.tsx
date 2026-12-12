import { errorMessage } from '../../api/errorMessage';
import { listContinue } from '../../api/progress';
import { ContinueSection, type ContinueState } from '../../features/continue/ContinueSection';
import { FeedPreview } from '../../features/feed/FeedPreview';
import { SearchLink } from '../../features/search/SearchLink';
import { useCurrentSession } from '../../lib/sessionContext';
import { useAsync } from '../../lib/useAsync';
import { PageTitle } from '../../ui/PageTitle';

export function HomePage() {
  return (
    <>
      <PageTitle tab="Trackr" hidden>
        Home
      </PageTitle>
      <SearchLink />
      <Continue />
      <FeedPreview />
    </>
  );
}

function Continue() {
  const { session, signInOffered } = useCurrentSession();
  const userId = session.status === 'signedIn' ? session.user.id : null;
  // Signing out, or another user, starts again: what was loaded is never shown to someone else.
  const items = useAsync(userId, (signal) => listContinue({ signal }));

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
      message: errorMessage(items.error, {
        tooMany: 'Too many requests.',
        other: 'What you are watching couldn’t be loaded.',
      }),
      onRetry: items.retry,
    };
  } else {
    state = { status: 'loading' };
  }
  return <ContinueSection state={state} />;
}
