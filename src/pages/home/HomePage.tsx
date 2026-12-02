import { ContinueSection } from '../../features/continue/ContinueSection';
import { FeedPreview } from '../../features/feed/FeedPreview';
import { SearchLink } from '../../features/search/SearchLink';
import { PageTitle } from '../../ui/PageTitle';

export function HomePage() {
  return (
    <>
      <PageTitle tab="Trackr" hidden>
        Home
      </PageTitle>
      <SearchLink />
      {/* Nobody is signed in, so there is nothing to continue. */}
      <ContinueSection items={[]} />
      <FeedPreview />
    </>
  );
}
