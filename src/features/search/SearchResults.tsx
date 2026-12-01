import { Link } from 'react-router';
import type { Title } from '../../api/types';
import { MEDIA_TYPES } from '../../lib/mediaType';
import { Badge } from '../../ui/Badge';
import { Poster } from '../../ui/Poster';
import { Skeleton } from '../../ui/Skeleton';
import styles from './SearchResults.module.css';

const PLACEHOLDERS = [1, 2, 3, 4, 5, 6];

export function SearchResults({ titles }: { titles: readonly Title[] }) {
  return (
    <ul className={styles.results}>
      {titles.map((title) => (
        <li key={title.id} className={styles.result}>
          <div className={styles.poster}>
            <Poster id={title.id} name={title.name} coverUrl={title.coverUrl} />
          </div>
          <div className={styles.text}>
            <h2 className={styles.name}>
              {/* Covers the whole result, so all of it can be clicked. */}
              <Link className={styles.link} to={`/title/${title.id}`}>
                {title.name}
              </Link>
            </h2>
            <p className={styles.facts}>
              <Badge>{MEDIA_TYPES[title.mediaType].one}</Badge>
              {title.year !== null && <span>{title.year}</span>}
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
    <div className={styles.results} aria-hidden="true" data-testid="results-skeleton">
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
