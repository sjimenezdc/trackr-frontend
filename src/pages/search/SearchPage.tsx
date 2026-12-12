import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { createSearchParams, useLocation, useNavigationType, useSearchParams } from 'react-router';
import { searchTitles } from '../../api/catalog';
import { errorMessage } from '../../api/errorMessage';
import type { SearchItem } from '../../api/types';
import { normalizeQuery } from '../../features/search/query';
import { RecentSearches } from '../../features/search/RecentSearches';
import { SearchForm } from '../../features/search/SearchForm';
import { SearchResults, SearchResultsSkeleton } from '../../features/search/SearchResults';
import { TypeFilter } from '../../features/search/TypeFilter';
import { isMediaType, type MediaTypeName } from '../../lib/mediaType';
import { languageOf, mapAsync, useAsync, type AsyncState } from '../../lib/useAsync';
import { useRecentSearches } from '../../lib/recentSearches';
import { useDebounced } from '../../lib/useDebounced';
import { EmptyState } from '../../ui/EmptyState';
import { ErrorState } from '../../ui/ErrorState';
import { PageTitle } from '../../ui/PageTitle';
import { recentSearches } from './recentSearches';
import { resultsCache } from './resultsCache';
import styles from './SearchPage.module.css';

const TYPING_PAUSE_MS = 300;
const MIN_QUERY_LENGTH = 2;

/** What is searched for is in the address. The text box runs ahead of it while someone types. */
export function SearchPage() {
  const [params, setParams] = useSearchParams();
  const query = normalizeQuery(params.get('q') ?? '');
  const typeParam = params.get('type');
  const type = isMediaType(typeParam) ? typeParam : null;

  const [text, setText] = useTextOfAddress(query);
  const wanted = normalizeQuery(text);
  const typed = useDebounced(wanted, TYPING_PAUSE_MS);
  const isLongEnough = [...query].length >= MIN_QUERY_LENGTH;

  const answer = useAsync(
    isLongEnough ? JSON.stringify([query, type]) : null,
    (signal) => searchTitles({ q: query, type: type ?? undefined }, signal),
    resultsCache,
  );
  const results = mapAsync(answer, ({ data }) => data);
  const resultsRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const recent = useRecentSearches(recentSearches);

  // Opened without a search, it is to type one: the heading would only be in the way.
  useEffect(() => {
    if (query === '') inputRef.current?.focus();
    // Only on arriving.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const search = (newQuery: string, newType: MediaTypeName | null) => {
    if (newQuery === query && newType === type) return;
    // Replaces the history entry, so that Back leaves the page.
    setParams(
      { ...(newQuery && { q: newQuery }), ...(newType && { type: newType }) },
      { replace: true },
    );
  };

  // Only when the typing pauses: browsers limit how often the address may change.
  const onTypingPause = useEffectEvent(() => search(wanted, type));
  useEffect(() => {
    if (typed === wanted) onTypingPause();
  }, [typed, wanted]);

  return (
    <>
      <PageTitle tab={query ? `${query} · Search · Trackr` : undefined} hidden>
        Search
      </PageTitle>
      <SearchForm
        text={text}
        inputRef={inputRef}
        onTextChange={setText}
        onClear={() => {
          setText('');
          // At once: there is no typing to wait for.
          search('', type);
        }}
        onSearch={(submitted) => {
          if (submitted === query && results.status === 'error') results.retry();
          recentSearches.add(submitted);
          search(submitted, type);
        }}
      />
      <TypeFilter value={type} onChange={(newType) => search(wanted, newType)} />
      <p className={styles.status} role="status">
        {statusOf(results)}
      </p>
      <div ref={resultsRef} tabIndex={-1} className={styles.results}>
        {results.status === 'idle' && wanted === '' && recent.length > 0 && (
          <RecentSearches
            searches={recent}
            toOf={(search) => ({
              search: `?${createSearchParams({ q: search, ...(type && { type }) })}`,
            })}
            onOpen={(search) => {
              setText(search);
              recentSearches.add(search);
            }}
            onClear={() => {
              recentSearches.clear();
              // The button goes away, and the focus would be lost with it.
              inputRef.current?.focus();
            }}
          />
        )}
        {results.status === 'idle' && (wanted !== '' || recent.length === 0) && (
          <EmptyState>{`Type at least ${MIN_QUERY_LENGTH} characters to search.`}</EmptyState>
        )}
        {results.status === 'loading' && <SearchResultsSkeleton />}
        {results.status === 'error' && (
          <ErrorState
            onRetry={() => {
              // The button goes away, and the focus would be lost with it.
              resultsRef.current?.focus({ preventScroll: true });
              results.retry();
            }}
          >
            {errorMessage(results.error, {
              tooMany: 'Too many searches.',
              other: 'Something went wrong with the search.',
            })}
          </ErrorState>
        )}
        {results.status === 'success' && results.data.length > 0 && (
          <SearchResults
            titles={results.data}
            language={languageOf(answer)}
            query={query}
            onOpen={() => recentSearches.add(query)}
          />
        )}
        {results.status === 'success' && results.data.length === 0 && (
          <EmptyState>
            {`No matches for “${query}”. Check the spelling, or try a shorter name or another type.`}
          </EmptyState>
        )}
      </div>
    </>
  );
}

/** The text of the box. Follows the address too, if it wasn't this page that changed it. */
function useTextOfAddress(query: string) {
  const { key } = useLocation();
  const isOwnChange = useNavigationType() === 'REPLACE';
  const [seenKey, setSeenKey] = useState(key);
  const [text, setText] = useState(query);

  if (key !== seenKey) {
    setSeenKey(key);
    if (!isOwnChange) setText(query);
  }
  return [text, setText] as const;
}

/** Read out by screen readers as it changes. Errors have an alert of their own. */
function statusOf(results: AsyncState<SearchItem[]>): string {
  switch (results.status) {
    case 'loading':
      return 'Searching…';
    case 'success':
      return countOf(results.data.length);
    default:
      return '';
  }
}

function countOf(titles: number): string {
  if (titles === 0) return 'No titles found';
  return titles === 1 ? '1 title' : `${titles} titles`;
}
