import { Link } from 'react-router';
import type { Title, TitlePreview } from '../../api/types';
import { countryName } from '../../lib/country';
import { useWords } from '../../lib/words/context';
import button from '../../ui/button.module.css';
import { EmptyState } from '../../ui/EmptyState';
import { ErrorState } from '../../ui/ErrorState';
import { Poster } from '../../ui/Poster';
import row from '../../ui/row.module.css';
import { Section } from '../../ui/Section';
import { Skeleton } from '../../ui/Skeleton';
import styles from './DiscoverRows.module.css';

/** What's recent on the user's services; signed out, there is no such row. */
export interface ServicesRow {
  titles: readonly Title[];
  /** False if they chose no services. */
  hasServices: boolean;
  unavailable: boolean;
}

export type DiscoverState =
  /** `withServices`: someone is signed in, so their services' row is coming too. */
  | { status: 'loading'; withServices: boolean; country: string }
  | { status: 'error'; message: string; onRetry: () => void }
  | {
      status: 'ready';
      trending: readonly Title[];
      books: readonly Title[];
      /** Null when nobody is signed in. */
      services: ServicesRow | null;
      /** The trending rows whose source failed. */
      unavailable: readonly ('trending' | 'books')[];
      /** ISO code, "ES": where the services were looked at. */
      country: string;
      /** What the titles' names are in (`Content-Language`), if the API said. */
      language: string | null;
      onRetry: () => void;
    };

const JUSTWATCH = 'https://www.justwatch.com';

/** Discover's rows of covers (discover.md D6): on your services, trending, books. */
export function DiscoverRows({ state }: { state: DiscoverState }) {
  const words = useWords();
  const { discover } = words;
  if (state.status === 'error') {
    return <ErrorState onRetry={state.onRetry}>{state.message}</ErrorState>;
  }
  const servicesTitle = discover.onServices(countryName(state.country, words.language));
  if (state.status === 'loading') {
    return (
      <>
        {state.withServices && <LoadingRow title={servicesTitle} />}
        <LoadingRow title={discover.trending} />
        <LoadingRow title={discover.books} />
      </>
    );
  }
  const { services, language, onRetry } = state;
  return (
    <>
      {services && (
        <Section title={servicesTitle}>
          {services.unavailable ? (
            <ErrorState onRetry={onRetry}>{discover.unavailable}</ErrorState>
          ) : !services.hasServices ? (
            <EmptyState
              action={
                <Link className={button.button} to="/services">
                  {discover.chooseServices}
                </Link>
              }
            >
              {discover.noServices}
            </EmptyState>
          ) : services.titles.length === 0 ? (
            <EmptyState>{discover.nothingOnServices}</EmptyState>
          ) : (
            <>
              <Covers titles={services.titles} language={language} />
              <p className={styles.credit}>
                {discover.credit}{' '}
                <a href={JUSTWATCH} target="_blank" rel="noopener">
                  JustWatch <span className="visually-hidden">{discover.newTab}</span>
                </a>
              </p>
            </>
          )}
        </Section>
      )}
      <TrendingRow
        title={discover.trending}
        titles={state.trending}
        unavailable={state.unavailable.includes('trending')}
        language={language}
        onRetry={onRetry}
      />
      <TrendingRow
        title={discover.books}
        titles={state.books}
        unavailable={state.unavailable.includes('books')}
        language={language}
        onRetry={onRetry}
      />
    </>
  );
}

/** A trending row: left out when it has nothing to show, as everything is on the list. */
function TrendingRow({
  title,
  titles,
  unavailable,
  language,
  onRetry,
}: {
  title: string;
  titles: readonly Title[];
  unavailable: boolean;
  language: string | null;
  onRetry: () => void;
}) {
  const { discover } = useWords();
  if (unavailable) {
    return (
      <Section title={title}>
        <ErrorState onRetry={onRetry}>{discover.unavailable}</ErrorState>
      </Section>
    );
  }
  if (titles.length === 0) return null;
  return (
    <Section title={title}>
      <Covers titles={titles} language={language} />
    </Section>
  );
}

function Covers({ titles, language }: { titles: readonly Title[]; language: string | null }) {
  return (
    <ul className={`${row.row} ${styles.row}`}>
      {titles.map((title) => (
        <li key={title.id}>
          <Card title={title} language={language} />
        </li>
      ))}
    </ul>
  );
}

function Card({ title, language }: { title: Title; language: string | null }) {
  const { mediaTypes } = useWords();
  const facts = [title.year, mediaTypes[title.mediaType].one].filter((fact) => fact !== null);
  return (
    <Link className={styles.card} to={`/title/${title.id}`} state={{ preview: previewOf(title) }}>
      <span className={styles.cover}>
        <Poster id={title.id} name={title.name} coverUrl={title.coverUrl} />
      </span>
      <span className={styles.name} lang={language ?? undefined}>
        {title.name}
      </span>{' '}
      <span className={styles.facts}>{facts.join(' · ')}</span>
    </Link>
  );
}

function LoadingRow({ title }: { title: string }) {
  return (
    <Section title={title}>
      <ul className={`${row.row} ${styles.row}`} aria-busy="true" data-testid="discover-skeleton">
        {[0, 1, 2, 3, 4].map((index) => (
          <li key={index} aria-hidden="true">
            <Skeleton className={styles.coverSkeleton} />
          </li>
        ))}
      </ul>
    </Section>
  );
}

function previewOf({ id, mediaType, name, year, coverUrl }: Title): TitlePreview {
  return { id, mediaType, name, year, coverUrl };
}
