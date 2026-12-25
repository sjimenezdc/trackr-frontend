import { Link, useParams } from 'react-router';
import { ApiError } from '../../api/client';
import { errorMessage } from '../../api/errorMessage';
import { getImport } from '../../api/imports';
import { importName } from '../../features/import/sources';
import { SIGN_IN_PANEL_ID, useCurrentSession } from '../../lib/sessionContext';
import { useAsync } from '../../lib/useAsync';
import { useWords } from '../../lib/words/context';
import button from '../../ui/button.module.css';
import { EmptyState } from '../../ui/EmptyState';
import { ErrorState } from '../../ui/ErrorState';
import { PageTitle } from '../../ui/PageTitle';
import { Skeleton } from '../../ui/Skeleton';
import styles from './ImportPage.module.css';

/** One import, from matching to applied (imports.md D1). For now: which it is, and its status. */
export function ImportPage() {
  const words = useWords();
  const { session, signInOffered } = useCurrentSession();
  const back = (
    <Link className={styles.back} to="/library/import">
      {words.imports.back}
    </Link>
  );

  if (session.status === 'unknown') {
    return (
      <>
        {back}
        <PageTitle hidden>{words.imports.title}</PageTitle>
        <Skeleton className={styles.skeleton} />
      </>
    );
  }
  if (session.status !== 'signedIn') {
    return (
      <>
        {back}
        <PageTitle>{words.imports.title}</PageTitle>
        <EmptyState
          action={
            signInOffered && (
              <button type="button" className={button.button} popoverTarget={SIGN_IN_PANEL_ID}>
                {words.account.signIn}
              </button>
            )
          }
        >
          {words.imports.signedOut}
        </EmptyState>
      </>
    );
  }
  return (
    <>
      {back}
      <OneImport key={session.user.id} />
    </>
  );
}

function OneImport() {
  const words = useWords();
  const { imports } = words;
  const { importId = '' } = useParams();
  const found = useAsync(`import ${importId}`, (signal) =>
    getImport(importId, { limit: 1, signal }),
  );

  if (found.status === 'error') {
    if (found.error instanceof ApiError && found.error.status === 404) {
      return (
        <>
          <PageTitle>{imports.title}</PageTitle>
          <EmptyState>{imports.notFound}</EmptyState>
        </>
      );
    }
    return (
      <>
        <PageTitle>{imports.title}</PageTitle>
        <ErrorState onRetry={found.retry}>
          {errorMessage(
            found.error,
            { tooMany: imports.tooMany, other: imports.importFailed },
            words,
          )}
        </ErrorState>
      </>
    );
  }
  if (found.status !== 'success') {
    return (
      <>
        <PageTitle hidden>{imports.title}</PageTitle>
        <Skeleton className={styles.skeleton} />
      </>
    );
  }
  const { import: shown } = found.data;
  return (
    <>
      <PageTitle>{importName(shown, words)}</PageTitle>
      <p className={styles.lead} role="status">
        {shown.status === 'matching' ? imports.matching : imports.statuses[shown.status]}
      </p>
    </>
  );
}
