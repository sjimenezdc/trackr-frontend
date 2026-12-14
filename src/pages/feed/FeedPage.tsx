import { useWords } from '../../lib/words/context';
import { EmptyState } from '../../ui/EmptyState';
import { PageTitle } from '../../ui/PageTitle';

export function FeedPage() {
  const { shell, pages } = useWords();
  return (
    <>
      <PageTitle>{shell.feed}</PageTitle>
      <EmptyState>{pages.feedEmpty}</EmptyState>
    </>
  );
}
