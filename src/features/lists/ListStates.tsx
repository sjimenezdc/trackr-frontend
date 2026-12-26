import { Link } from 'react-router';
import { SIGN_IN_PANEL_ID } from '../../lib/sessionContext';
import { useWords } from '../../lib/words/context';
import button from '../../ui/button.module.css';
import { EmptyState } from '../../ui/EmptyState';
import { PageTitle } from '../../ui/PageTitle';

/**
 * A lists page for someone signed out: lists are the user's own, so it offers to sign in, or says
 * there is nothing yet when signing in isn't offered.
 */
export function ListsSignedOut({ signInOffered }: { signInOffered: boolean }) {
  const words = useWords();
  return (
    <>
      <PageTitle>{words.lists.title}</PageTitle>
      {signInOffered ? (
        <EmptyState
          action={
            <button type="button" className={button.button} popoverTarget={SIGN_IN_PANEL_ID}>
              {words.account.signIn}
            </button>
          }
        >
          {words.lists.signedOut}
        </EmptyState>
      ) : (
        <EmptyState>{words.lists.nothingYet}</EmptyState>
      )}
    </>
  );
}

/**
 * Another user's list, or one that doesn't exist (lists.md D19): the not-found page's words and
 * its way Home, in place, as a page can't show another page.
 */
export function ListNotFound() {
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
