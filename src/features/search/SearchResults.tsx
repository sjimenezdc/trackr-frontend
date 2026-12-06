import { Link } from 'react-router';
import type { TitlePreview } from '../../api/types';
import { highlight } from '../../lib/highlight';
import { MEDIA_TYPES } from '../../lib/mediaType';
import panel from '../../ui/panel.module.css';
import { Poster } from '../../ui/Poster';
import { Skeleton } from '../../ui/Skeleton';
import styles from './SearchResults.module.css';

const PLACEHOLDERS = [1, 2, 3, 4, 5, 6];

interface Props {
  /** Search items: only what a link to a title passes on is shown. */
  titles: readonly TitlePreview[];
  /** What was searched for, to mark it in the names. */
  query: string;
  /** A title is about to be opened. */
  onOpen?: () => void;
}

/** One list at every width, as in design v3. */
export function SearchResults({ titles, query, onOpen }: Props) {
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
              >
                {highlight(title.name, query).map(({ text, isMatch }, index) =>
                  isMatch ? <mark key={index}>{text}</mark> : text,
                )}
              </Link>
            </h2>
            <p className={styles.facts}>
              {[MEDIA_TYPES[title.mediaType].one, title.year].filter(Boolean).join(' · ')}
            </p>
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

function previewOf({ id, mediaType, name, year, coverUrl }: TitlePreview): TitlePreview {
  return { id, mediaType, name, year, coverUrl };
}
