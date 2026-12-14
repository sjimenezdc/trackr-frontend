import { Link } from 'react-router';
import type { ContinueItem, SeriesContinueItem } from '../../api/types';
import { formatReading } from '../../lib/format';
import { useWords } from '../../lib/words/context';
import type { Words } from '../../lib/words/index';
import { MEDIA_TYPES } from '../../lib/mediaType';
import { Badge } from '../../ui/Badge';
import { Poster } from '../../ui/Poster';
import { Skeleton } from '../../ui/Skeleton';
import styles from './ContinueCard.module.css';

/** A series and the episode to watch next, or a book and the page you are on. */
/** `language`: the title's name is in it, for screen readers. */
export function ContinueCard({
  item,
  language = null,
}: {
  item: ContinueItem;
  language?: string | null;
}) {
  const words = useWords();
  const { title } = item;
  const position =
    item.kind === 'episodes'
      ? episodeOf(item, words)
      : formatReading(
          {
            currentPage: item.currentPage,
            pageTotal: item.pageTotal,
            pageCount: item.title.pageCount,
          },
          words,
        );
  return (
    <article className={styles.card}>
      <Poster id={title.id} name={title.name} coverUrl={title.coverUrl} />
      <Badge>{MEDIA_TYPES[title.mediaType].one}</Badge>
      <h3 className={styles.name}>
        {/* Covers the whole card, so all of it can be clicked. */}
        <Link className={styles.link} to={`/title/${title.id}`} lang={language ?? undefined}>
          {title.name}
        </Link>
      </h3>
      <p className={styles.position} title={position}>
        {position}
      </p>
      {item.kind === 'episodes' ? (
        <progress
          className={styles.bar}
          data-activity="watching"
          aria-label={words.continue.watched(
            title.name,
            String(item.watchedCount),
            String(item.airedCount),
          )}
          max={item.airedCount}
          value={item.watchedCount}
        />
      ) : (
        // A bar only for the reader's own edition: the typical count is an estimate.
        item.currentPage !== null &&
        item.pageTotal !== null && (
          <progress
            className={styles.bar}
            data-activity="reading"
            aria-label={words.continue.read(
              title.name,
              String(item.currentPage),
              String(item.pageTotal),
            )}
            max={item.pageTotal}
            value={item.currentPage}
          />
        )
      )}
    </article>
  );
}

function episodeOf({ next }: SeriesContinueItem, words: Words): string {
  const episode = words.continue.episode(String(next.season), String(next.episode));
  return `${episode}${next.name ? ` · ${next.name}` : ''}`;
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
