import { EmptyState } from '../../ui/EmptyState';
import { PageTitle } from '../../ui/PageTitle';

export function HomePage() {
  return (
    <>
      <PageTitle tab="Trackr" hidden>
        Home
      </PageTitle>
      <EmptyState>Search, Continue and the Feed preview are on their way.</EmptyState>
    </>
  );
}
