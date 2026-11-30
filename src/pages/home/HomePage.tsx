import { createSearchParams, useNavigate } from 'react-router';
import { SearchForm } from '../../features/search/SearchForm';
import { EmptyState } from '../../ui/EmptyState';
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
      <EmptyState>Continue and the Feed preview are on their way.</EmptyState>
    </>
  );
}
