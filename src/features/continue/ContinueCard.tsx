import { Link } from 'react-router';
import type { SeriesContinueItem } from '../../api/types';
import { MEDIA_TYPES } from '../../lib/mediaType';
import { Badge } from '../../ui/Badge';
import { Poster } from '../../ui/Poster';
import { Skeleton } from '../../ui/Skeleton';
import styles from './ContinueCard.module.css';

/** A series and the episode to watch next. */
export function ContinueCard({ item }: { item: SeriesContinueItem }) {
  const { title, next, watchedCount, airedCount } = item;
  const position = `S${next.season} · E${next.episode}${next.name ? ` · ${next.name}` : ''}`;
  return (
    <article className={styles.card}>
      <Poster id={title.id} name={title.name} coverUrl={title.coverUrl} />
      <Badge>{MEDIA_TYPES[title.mediaType].one}</Badge>
      <h3 className={styles.name}>
        {/* Covers the whole card, so all of it can be clicked. */}
        <Link className={styles.link} to={`/title/${title.id}`}>
          {title.name}
        </Link>
      </h3>
      <p className={styles.position} title={position}>
        {position}
      </p>
      <progress
        className={styles.bar}
        data-activity="watching"
        aria-label={`${title.name}: ${watchedCount} of ${airedCount} episodes watched`}
        max={airedCount}
        value={watchedCount}
      />
    </article>
  );
}

/** A card's place while it loads, with its size. */
export function ContinueCardSkeleton() {
  return (
    <div className={styles.card} aria-hidden="true">
      <Skeleton className={styles.posterSkeleton} />
      <Skeleton className={styles.lineSkeleton} />
      <Skeleton className={styles.lineSkeleton} />
    </div>
  );
}
