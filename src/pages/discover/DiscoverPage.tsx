import { EmptyState } from '../../ui/EmptyState';
import { PageTitle } from '../../ui/PageTitle';

export function DiscoverPage() {
  return (
    <>
      <PageTitle>Discover</PageTitle>
      <EmptyState>
        Nothing here yet. Trending titles and people to follow will show up here.
      </EmptyState>
    </>
  );
}
