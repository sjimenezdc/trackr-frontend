import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { getTitle } from '../../api/catalog';
import { ApiError } from '../../api/client';
import { errorMessage } from '../../api/errorMessage';
import { Adaptations } from '../../features/title/Adaptations';
import { BOOK_SERIES_ID, BookSeries, hasSeriesToShow } from '../../features/title/BookSeries';
import { Seasons } from '../../features/title/Seasons';
import { Synopsis } from '../../features/title/Synopsis';
import { TrailerButton } from '../../features/title/TrailerButton';
import { AddToList } from '../../features/lists/AddToList';
import { BodySkeleton, TitleLayout, TitleSkeleton } from '../../features/title/TitleLayout';
import { WatchOptions } from '../../features/title/WatchOptions';
import { utcDay } from '../../lib/format';
import { useCurrentSession } from '../../lib/sessionContext';
import { useAddToList } from './useAddToList';
import { languageOf, mapAsync, useAsync } from '../../lib/useAsync';
import { useTabTitle } from '../../lib/useTabTitle';
import { useWords } from '../../lib/words/context';
import button from '../../ui/button.module.css';
import { EmptyState } from '../../ui/EmptyState';
import { ErrorState } from '../../ui/ErrorState';
import { PageTitle } from '../../ui/PageTitle';
import { asTitle, previewFrom } from './preview';
import { useAdaptations } from './useAdaptations';
import { useBookSeries } from './useBookSeries';
import styles from './TitlePage.module.css';
import { useInLanguage } from './useInLanguage';
import { useYourReading } from './useYourReading';
import { useTitleVideos } from './useTitleVideos';
import { useWatchOptions, type WatchOptionsLoad } from './useWatchOptions';
import { useYourSeasons } from './useYourSeasons';
import { YourEntry } from './YourEntry';

export function TitlePage() {
  const words = useWords();
  const { titleId = '' } = useParams();
  // In the website's language, which is the one asked for, once the API has it.
  const answer = useInLanguage(
    titleId,
    useAsync(titleId, (signal) => getTitle(titleId, signal)),
    words.language,
    (signal) => getTitle(titleId, signal),
  );
  const title = mapAsync(answer, ({ data }) => data);
  const language = languageOf(answer);
  const content = useRef<HTMLDivElement>(null);
  const isSeries =
    title.status === 'success' &&
    (title.data.mediaType === 'tv' || title.data.mediaType === 'anime');
  const yours = useYourSeasons(titleId, isSeries);
  const { session } = useCurrentSession();
  const signedOut = session.status === 'signedOut';
  const addToList = useAddToList(titleId, session.status === 'signedIn' ? session.user.id : null);
  const isBook = title.status === 'success' && title.data.mediaType === 'book';
  // Removing a book from the list removes its page, and Undo puts it back.
  const [pageChanges, setPageChanges] = useState(0);
  const reading = useYourReading(titleId, isBook, pageChanges);
  const watch = useWatchOptions(titleId, title.status === 'success' ? title.data.mediaType : null);
  const videos = useTitleVideos(titleId, title.status === 'success' ? title.data.mediaType : null);
  const preview = previewFrom(useLocation().state, titleId);
  const navigate = useNavigate();
  const keptId = title.status === 'success' && title.data.id !== titleId ? title.data.id : null;
  // A merged title's are asked for once the address is the kept one's, so only once.
  const adaptations = useAdaptations(
    titleId,
    title.status === 'success' && keptId === null ? title.data.mediaType : null,
  );
  const bookSeries = useBookSeries(
    titleId,
    title.status === 'success' && keptId === null ? title.data.mediaType : null,
  );
  useEffect(() => {
    if (keptId === null || title.status !== 'success') return;
    // A title merged into another answers as the kept one: its address is the kept one's, in
    // place of this one. What is known goes along, so the page doesn't blink while it loads.
    const { id, mediaType, name, year, coverUrl } = title.data;
    void navigate(`/title/${keptId}`, {
      replace: true,
      state: { preview: { id, mediaType, name, year, coverUrl } },
    });
  }, [keptId, navigate, title]);
  // What the link knew, while the rest loads.
  const shown =
    title.status === 'success'
      ? title.data
      : title.status === 'loading' && preview
        ? asTitle(preview)
        : null;

  return (
    <>
      {/* Always there, or screen readers miss what appears in it. */}
      <p className="visually-hidden" role="status" lang={language ?? undefined}>
        {title.status === 'loading' && words.titlePage.loading}
        {title.status === 'success' && title.data.name}
      </p>
      <div ref={content} tabIndex={-1} className={styles.content}>
        {title.status === 'loading' && !shown && <Loading />}
        {/* One layout while loading and after, so that the heading stays the same element. */}
        {shown && (
          <TitleLayout
            title={shown}
            language={language}
            seriesHref={
              bookSeries && hasSeriesToShow(bookSeries.series) ? `#${BOOK_SERIES_ID}` : null
            }
            headerEnd={
              title.status === 'success' && (
                <div className={styles.headerEnd}>
                  {videos && (
                    <TrailerButton videos={videos} name={title.data.name} language={language} />
                  )}
                  {session.status === 'signedIn' && (
                    <AddToList name={title.data.name} language={language} {...addToList} />
                  )}
                </div>
              )
            }
          >
            {title.status === 'success' ? (
              <>
                {/* Marking episodes or saving a page can change the status: it loads again. */}
                <YourEntry
                  titleId={title.data.id}
                  mediaType={title.data.mediaType}
                  canComplete={
                    !isSeries ||
                    title.data.status === 'finished' ||
                    title.data.status === 'cancelled'
                  }
                  onCompleted={yours.refresh}
                  version={yours.version + reading.version}
                  onPageChanged={() => setPageChanges((count) => count + 1)}
                  progress={
                    reading.reading ? { kind: 'pages', reading: reading.reading } : yours.tracking
                  }
                />
                <Watch watch={watch} />
                <Synopsis
                  text={title.data.synopsis}
                  language={title.data.synopsisLanguage ?? language}
                  source={title.data.synopsisSource}
                />
                {bookSeries && (
                  <BookSeries
                    series={bookSeries.series}
                    titleId={title.data.id}
                    language={bookSeries.language}
                  />
                )}
                {adaptations && (
                  <Adaptations
                    adaptations={adaptations.adaptations}
                    language={adaptations.language}
                  />
                )}
                <Seasons
                  seasons={'seasons' in title.data ? title.data.seasons : []}
                  progress={yours.progress}
                  load={yours.load}
                  signedOut={signedOut}
                  today={utcDay()}
                  language={language}
                />
              </>
            ) : (
              <BodySkeleton />
            )}
          </TitleLayout>
        )}
        {title.status === 'error' &&
          (isNotFound(title.error) ? (
            <NotFound />
          ) : (
            <>
              <PageTitle>{words.titlePage.notAvailable}</PageTitle>
              <ErrorState
                onRetry={() => {
                  // The button goes away, and the focus would be lost with it.
                  content.current?.focus({ preventScroll: true });
                  title.retry();
                }}
              >
                {errorMessage(
                  title.error,
                  { tooMany: words.titlePage.tooMany, other: words.titlePage.failed },
                  words,
                )}
              </ErrorState>
            </>
          ))}
      </div>
    </>
  );
}

/** Where to watch it, for films, series and anime. */
function Watch({
  watch: { watch, country, changeCountry, previous, mine },
}: {
  watch: WatchOptionsLoad;
}) {
  const words = useWords();
  const choice = { country, onChange: changeCountry };
  if (watch.status === 'idle') return null;
  if (watch.status === 'success') {
    return <WatchOptions state="ready" options={watch.data} choice={choice} mine={mine} />;
  }
  if (watch.status === 'loading') {
    // Another country: the panel stays, so the select keeps the focus.
    return previous ? (
      <WatchOptions state="ready" options={previous} choice={choice} mine={mine} updating />
    ) : (
      <WatchOptions state="loading" />
    );
  }
  const message = errorMessage(
    watch.error,
    { tooMany: words.watch.tooMany, other: words.watch.failed },
    words,
  );
  return previous ? (
    <WatchOptions
      state="ready"
      options={previous}
      choice={choice}
      mine={mine}
      problem={{ message, onRetry: watch.retry }}
    />
  ) : (
    <WatchOptions state="error" message={message} onRetry={watch.retry} />
  );
}

function Loading() {
  useTabTitle('Trackr');
  return <TitleSkeleton />;
}

function NotFound() {
  const { titlePage, pages } = useWords();
  return (
    <>
      <PageTitle>{titlePage.notFound}</PageTitle>
      <EmptyState
        action={
          <Link className={button.button} to="/">
            {pages.goHome}
          </Link>
        }
      >
        {titlePage.notFoundLead}
      </EmptyState>
    </>
  );
}

/** 400 is an id that can't be one, so there is nothing at that address either. */
function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 404 || error.status === 400);
}
