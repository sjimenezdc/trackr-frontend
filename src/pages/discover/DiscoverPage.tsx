import { listDiscover, listMyDiscover } from '../../api/discover';
import { errorMessage } from '../../api/errorMessage';
import { DiscoverRows, type DiscoverState } from '../../features/discover/DiscoverRows';
import { useCurrentSession } from '../../lib/sessionContext';
import { useAsync } from '../../lib/useAsync';
import { useCountry } from '../../lib/useCountry';
import { useWords } from '../../lib/words/context';
import { PageTitle } from '../../ui/PageTitle';

export function DiscoverPage() {
  const words = useWords();
  const { session } = useCurrentSession();
  const userId = session.status === 'signedIn' ? session.user.id : null;
  const [country] = useCountry();
  // Nothing until Trackr knows whether someone is signed in; another user starts again, so what was
  // loaded for one is never shown to someone else.
  const key =
    session.status === 'unknown' ? null : userId === null ? 'public' : `${userId} ${country}`;
  const rows = useAsync(key, async (signal) => {
    if (userId === null) {
      const { data, language } = await listDiscover({ signal });
      return { ...data, services: null, language };
    }
    const { data, language } = await listMyDiscover({ country, signal });
    return { ...data, language };
  });

  let state: DiscoverState;
  if (rows.status === 'success') {
    const { trending, books, services, language } = rows.data;
    const unavailable: readonly ('trending' | 'books' | 'services')[] = rows.data.unavailable;
    state = {
      status: 'ready',
      trending,
      books,
      services: services && {
        titles: services.titles,
        hasServices: services.hasServices,
        unavailable: unavailable.includes('services'),
      },
      unavailable: unavailable.filter((row): row is 'trending' | 'books' => row !== 'services'),
      country,
      language,
      onRetry: rows.retry,
    };
  } else if (rows.status === 'error') {
    state = {
      status: 'error',
      message: errorMessage(
        rows.error,
        { tooMany: words.discover.tooMany, other: words.discover.failed },
        words,
      ),
      onRetry: rows.retry,
    };
  } else {
    state = { status: 'loading', withServices: userId !== null, country };
  }
  return (
    <>
      <PageTitle>{words.shell.discover}</PageTitle>
      <DiscoverRows state={state} />
    </>
  );
}
