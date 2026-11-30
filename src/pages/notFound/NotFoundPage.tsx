import { Link } from 'react-router';
import button from '../../ui/button.module.css';
import { EmptyState } from '../../ui/EmptyState';
import { PageTitle } from '../../ui/PageTitle';

export function NotFoundPage() {
  return (
    <>
      <PageTitle>Page not found</PageTitle>
      <EmptyState
        action={
          <Link className={button.button} to="/">
            Go to Home
          </Link>
        }
      >
        There is nothing at this address.
      </EmptyState>
    </>
  );
}
