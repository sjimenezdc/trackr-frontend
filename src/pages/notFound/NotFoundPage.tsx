import { Link } from 'react-router';
import { useWords } from '../../lib/words/context';
import button from '../../ui/button.module.css';
import { EmptyState } from '../../ui/EmptyState';
import { PageTitle } from '../../ui/PageTitle';

export function NotFoundPage() {
  const { pages } = useWords();
  return (
    <>
      <PageTitle>{pages.notFound}</PageTitle>
      <EmptyState
        action={
          <Link className={button.button} to="/">
            {pages.goHome}
          </Link>
        }
      >
        {pages.notFoundLead}
      </EmptyState>
    </>
  );
}
