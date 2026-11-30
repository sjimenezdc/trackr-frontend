import { createSearchParams, useNavigate } from 'react-router';
import { ContinueSection } from '../../features/continue/ContinueSection';
import { FeedPreview } from '../../features/feed/FeedPreview';
import { SearchForm } from '../../features/search/SearchForm';
import { PageTitle } from '../../ui/PageTitle';

export function HomePage() {
  const navigate = useNavigate();

  return (
    <>
      <PageTitle tab="Trackr" hidden>
        Home
      </PageTitle>
      <SearchForm
        onSearch={(q) => {
          void navigate({ pathname: '/search', search: `?${createSearchParams({ q })}` });
        }}
      />
      {/* Nobody is signed in, so there is nothing to continue. */}
      <ContinueSection items={[]} />
      <FeedPreview />
    </>
  );
}
