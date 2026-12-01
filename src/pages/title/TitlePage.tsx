import { useRef } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { getTitle } from '../../api/catalog';
import { ApiError } from '../../api/client';
import { errorMessage } from '../../api/errorMessage';
import { Credits } from '../../features/title/Credits';
import { Seasons } from '../../features/title/Seasons';
import { Synopsis } from '../../features/title/Synopsis';
import { TitleLayout, TitleSkeleton } from '../../features/title/TitleLayout';
import { useAsync } from '../../lib/useAsync';
import { useTabTitle } from '../../lib/useTabTitle';
import { BackButton } from '../../ui/BackButton';
import button from '../../ui/button.module.css';
import { EmptyState } from '../../ui/EmptyState';
import { ErrorState } from '../../ui/ErrorState';
import { PageTitle } from '../../ui/PageTitle';
import styles from './TitlePage.module.css';

export function TitlePage() {
  const { titleId = '' } = useParams();
  const title = useAsync(titleId, (signal) => getTitle(titleId, signal));
  const content = useRef<HTMLDivElement>(null);
  const goBack = useGoBack();

  return (
    <>
      <BackButton onClick={goBack} />
      {/* Always there, or screen readers miss what appears in it. */}
      <p className="visually-hidden" role="status">
        {title.status === 'loading' && 'Loading…'}
        {title.status === 'success' && title.data.name}
      </p>
      <div ref={content} tabIndex={-1} className={styles.content}>
        {title.status === 'loading' && <Loading />}
        {title.status === 'success' && (
          <TitleLayout title={title.data}>
            <Synopsis text={title.data.synopsis} />
            <Credits mediaType={title.data.mediaType} credits={title.data.credits} />
            <Seasons seasons={title.data.seasons} />
          </TitleLayout>
        )}
        {title.status === 'error' &&
          (isNotFound(title.error) ? (
            <NotFound />
          ) : (
            <>
              <PageTitle>Title not available</PageTitle>
              <ErrorState
                onRetry={() => {
                  // The button goes away, and the focus would be lost with it.
                  content.current?.focus({ preventScroll: true });
                  title.retry();
                }}
              >
                {errorMessage(title.error, {
                  tooMany: 'Too many requests.',
                  other: 'Something went wrong while loading this title.',
                })}
              </ErrorState>
            </>
          ))}
      </div>
    </>
  );
}

/** Back to wherever they came from, or to Home if this page was the first. */
function useGoBack(): () => void {
  const navigate = useNavigate();
  // What React Router calls the first page of a visit. It survives reloading the page.
  const isFirst = useLocation().key === 'default';

  return () => void (isFirst ? navigate('/', { replace: true }) : navigate(-1));
}

function Loading() {
  useTabTitle('Trackr');
  return <TitleSkeleton />;
}

function NotFound() {
  return (
    <>
      <PageTitle>Title not found</PageTitle>
      <EmptyState
        action={
          <Link className={button.button} to="/">
            Go to Home
          </Link>
        }
      >
        Trackr has no title at this address.
      </EmptyState>
    </>
  );
}

/** 400 is an id that can't be one, so there is nothing at that address either. */
function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 404 || error.status === 400);
}
