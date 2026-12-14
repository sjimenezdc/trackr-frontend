import { Link } from 'react-router';
import type { SearchItem, TitlePreview } from '../../api/types';
import { formatNames, formatPages } from '../../lib/format';
import { useWords } from '../../lib/words/context';
import type { Words } from '../../lib/words/index';
import { highlight } from '../../lib/highlight';
import { MEDIA_TYPES } from '../../lib/mediaType';
import panel from '../../ui/panel.module.css';
import { Poster } from '../../ui/Poster';
import { Skeleton } from '../../ui/Skeleton';
import styles from './SearchResults.module.css';

const PLACEHOLDERS = [1, 2, 3, 4, 5, 6];

interface Props {
  titles: readonly SearchItem[];
  /** What was searched for, to mark it in the names. */
  query: string;
  /** A title is about to be opened. */
  onOpen?: () => void;
  /** What the names are in (`Content-Language`), for screen readers; null if unknown. */
  language?: string | null;
}

/** One list at every width, as in design v3. */
export function SearchResults({ titles, query, onOpen, language = null }: Props) {
  const words = useWords();
  return (
    <ul className={`${panel.panel} ${styles.results}`}>
      {titles.map((title) => (
        <li key={title.id} className={styles.result}>
          <div className={styles.poster}>
            <Poster id={title.id} name={title.name} coverUrl={title.coverUrl} />
          </div>
          <div className={styles.text}>
            <h2 className={styles.name}>
              {/* Covers the whole row, so all of it can be clicked. */}
              <Link
                className={styles.link}
                to={`/title/${title.id}`}
                state={{ preview: previewOf(title) }}
                onClick={onOpen}
                lang={language ?? undefined}
              >
                {highlight(title.name, query).map(({ text, isMatch }, index) =>
                  isMatch ? <mark key={index}>{text}</mark> : text,
                )}
              </Link>
            </h2>
            <p className={styles.facts}>{factsOf(title, words)}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Takes the place of the results while they load. */
export function SearchResultsSkeleton() {
  return (
    <div
      className={`${panel.panel} ${styles.results}`}
      aria-hidden="true"
      data-testid="results-skeleton"
    >
      {PLACEHOLDERS.map((key) => (
        <div key={key} className={styles.result}>
          <Skeleton className={`${styles.poster} ${styles.posterSkeleton}`} />
          <div className={styles.text}>
            <Skeleton className={styles.nameSkeleton} />
            <Skeleton className={styles.factsSkeleton} />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Books found by name are told apart by their author and length. */
const MAX_AUTHORS = 2;

function factsOf(item: SearchItem, words: Words): string {
  const facts: (string | number | null)[] = [MEDIA_TYPES[item.mediaType].one, item.year];
  if (item.mediaType === 'book') {
    facts.push(
      formatNames(item.creators?.map(({ name }) => name) ?? [], MAX_AUTHORS, words),
      item.pageCount && formatPages(item.pageCount, words),
    );
  }
  return facts.filter(Boolean).join(' · ');
}

function previewOf({ id, mediaType, name, year, coverUrl }: SearchItem): TitlePreview {
  return { id, mediaType, name, year, coverUrl };
}
