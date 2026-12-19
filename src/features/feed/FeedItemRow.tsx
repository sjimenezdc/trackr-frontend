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
  /**
   * Marks the row's episodes as watched (feed.md N-D21), with what the row is ("Severance S2 ·
   * E1–3"). Only for aired episodes; absent, there is no ✓.
   */
  onMark?: (item: FeedItem, label: string) => void;
  /** This row is being marked. */
  saving?: boolean;
  /** What the name is in (`Content-Language`), for screen readers; null if unknown. */
  language: string | null;
  /** 'YYYY-MM-DD', where the reader is: the date is said from it ("Tomorrow"). */
  today: string;
}

/**
 * One row of the feed (feed.md N-D12): a season's aired episodes left to watch, the episodes of one
 * season coming up on one day, or a season that starts that day (N-D15, N-D19).
 */
export function FeedItemRow({ item, language, today, onMark, saving = false }: Props) {
  const words = useWords();
  const { title, watchOn } = item;
  const markable = onMark !== undefined && item.season !== null && item.lastEpisode !== null;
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
        <p className={styles.facts}>{factsOf(item, words, today)}</p>
      </div>
      <div className={styles.side}>
        <time className={styles.day} dateTime={item.airDate}>
          {formatDay(item.airDate, today, words)}
        </time>
        {watchOn?.logoUrl && (
          <img
            className={styles.logo}
            src={watchOn.logoUrl}
            alt={words.feed.watchOn(watchOn.name)}
            title={watchOn.name}
            width={24}
            height={24}
            loading="lazy"
          />
        )}
      </div>
      {markable && (
        <button
          type="button"
          className={styles.mark}
          aria-label={words.feed.markWatched(labelOf(item, words))}
          // Only looks disabled while saving: a disabled button would lose the focus.
          aria-disabled={saving || undefined}
          onClick={() => {
            if (!saving) onMark(item, labelOf(item, words));
          }}
        >
          {saving ? <span className={styles.spinner} aria-hidden="true" /> : '✓'}
        </button>
      )}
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

/** The key of an item in its list. */
export function feedItemKey({ title, airDate, season }: FeedItem): string {
  return `${title.id} ${airDate} ${season ?? 'film'}`;
}

/** "Severance S2 · E1–3": what a mark is of. */
function labelOf({ title, season, firstEpisode, lastEpisode }: FeedItem, words: Words): string {
  const range =
    firstEpisode === lastEpisode ? String(firstEpisode) : `${firstEpisode}–${lastEpisode}`;
  return `${title.name} ${words.feed.episodes(String(season), range)}`;
}

/**
 * A film: "Released", or "In cinemas" when it is still to come (N-D27).
 * "S2 · E6"; "S2 · E1–8 · 5 to watch" when some in between are watched; with "Season 3 premiere"
 * or "Series premiere" first. A season with no episodes listed yet is only its premiere.
 */
function factsOf(
  {
    season,
    firstEpisode,
    lastEpisode,
    episodeCount,
    seasonPremiere,
    seriesPremiere,
    airDate,
  }: FeedItem,
  words: Words,
  today: string,
): string {
  const { feed } = words;
  if (season === null) return airDate <= today ? feed.released : feed.inCinemas;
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
