import { EmptyState } from '../../ui/EmptyState';
import { PageTitle } from '../../ui/PageTitle';

export function FeedPage() {
  return (
    <>
      <PageTitle>Feed</PageTitle>
      <EmptyState>Nothing here yet. What your friends read and watch will show up here.</EmptyState>
    </>
  );
}
