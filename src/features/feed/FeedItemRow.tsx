import { Link } from 'react-router';
import type { FeedItem, TitlePreview } from '../../api/types';
import { formatDay, formatPlural } from '../../lib/format';
import { useWords } from '../../lib/words/context';
import type { Words } from '../../lib/words/index';
import { Poster } from '../../ui/Poster';
import { Skeleton } from '../../ui/Skeleton';
import styles from './FeedItemRow.module.css';

interface Props {
  item: FeedItem;
  /** What the name is in (`Content-Language`), for screen readers; null if unknown. */
  language: string | null;
  /** 'YYYY-MM-DD', where the reader is: the date is said from it ("Tomorrow"). */
  today: string;
}

/**
 * One row of the feed (feed.md N-D12): a season's aired episodes left to watch, the episodes of one
 * season coming up on one day, or a season that starts that day (N-D15, N-D19).
 */
export function FeedItemRow({ item, language, today }: Props) {
  const words = useWords();
  const { title } = item;
  return (
    <li className={styles.row}>
      <div className={styles.poster}>
        <Poster id={title.id} name={title.name} coverUrl={title.coverUrl} />
      </div>
      <div className={styles.text}>
        <h3 className={styles.name}>
          <Link
            className={styles.link}
            to={`/title/${title.id}`}
            state={{ preview: previewOf(title) }}
            lang={language ?? undefined}
          >
            {title.name}
          </Link>
        </h3>
        <p className={styles.facts}>{factsOf(item, words)}</p>
      </div>
      <time className={styles.day} dateTime={item.airDate}>
        {formatDay(item.airDate, today, words)}
      </time>
    </li>
  );
}

/** Takes the place of a row while it loads. */
export function FeedItemRowSkeleton() {
  return (
    <li className={styles.row}>
      <Skeleton className={`${styles.poster} ${styles.posterSkeleton}`} />
      <div className={styles.text}>
        <Skeleton className={styles.nameSkeleton} />
        <Skeleton className={styles.factsSkeleton} />
      </div>
    </li>
  );
}

/**
 * "S2 · E6"; "S2 · E1–8 · 5 to watch" when some in between are watched; with "Season 3 premiere"
 * or "Series premiere" first. A season with no episodes listed yet is only its premiere.
 */
function factsOf(
  { season, firstEpisode, lastEpisode, episodeCount, seasonPremiere, seriesPremiere }: FeedItem,
  words: Words,
): string {
  const { feed } = words;
  const premiere = seriesPremiere
    ? feed.seriesPremiere
    : seasonPremiere
      ? feed.seasonPremiere(String(season))
      : null;
  if (firstEpisode === null || lastEpisode === null) {
    return premiere ?? feed.seasonPremiere(String(season));
  }
  const range =
    firstEpisode === lastEpisode ? String(firstEpisode) : `${firstEpisode}–${lastEpisode}`;
  const toWatch =
    episodeCount < lastEpisode - firstEpisode + 1
      ? formatPlural(episodeCount, feed.toWatch, words)
      : null;
  return [premiere, feed.episodes(String(season), range), toWatch].filter(Boolean).join(' · ');
}

function previewOf({ id, mediaType, name, year, coverUrl }: FeedItem['title']): TitlePreview {
  return { id, mediaType, name, year, coverUrl };
}
