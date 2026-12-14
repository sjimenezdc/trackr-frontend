import { useWords } from '../../lib/words/context';
import { EmptyState } from '../../ui/EmptyState';
import { PageTitle } from '../../ui/PageTitle';

export function DiscoverPage() {
  const { shell, pages } = useWords();
  return (
    <>
      <PageTitle>{shell.discover}</PageTitle>
      <EmptyState>{pages.discoverEmpty}</EmptyState>
    </>
  );
}
