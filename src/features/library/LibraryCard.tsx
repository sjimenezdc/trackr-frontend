import { Link } from 'react-router';
import type { LibraryItem, TitlePreview } from '../../api/types';
import { formatNumber, formatReading } from '../../lib/format';
import { ratingNumber, starsWords } from '../../lib/rating';
import { useWords } from '../../lib/words/context';
import type { Words } from '../../lib/words/index';
import { Poster } from '../../ui/Poster';
import { Skeleton } from '../../ui/Skeleton';
import styles from './LibraryCard.module.css';

interface Props {
  item: LibraryItem;
  /** What the name is in (`Content-Language`), for screen readers; null if unknown. */
  language: string | null;
}

/** A title on the user's list: its cover, name, and where they are or what it is. */
export function LibraryCard({ item, language }: Props) {
  const words = useWords();
  const { entry, title } = item;
  const read = readOf(item) ?? watchedOf(item);

  return (
    <Link className={styles.card} to={`/title/${title.id}`} state={{ preview: previewOf(title) }}>
      <span className={styles.cover}>
        <Poster
          id={title.id}
          name={title.name}
          coverUrl={title.coverUrl}
          badged={entry.rating !== null}
        />
        {entry.rating && (
          // Read once, after the name: see below.
          <span className={styles.rating} aria-hidden="true">
            <span className={styles.star}>★</span> {ratingNumber(entry.rating.value)}
          </span>
        )}
        {read !== null && (
          <span className={styles.line} aria-hidden="true">
            <span style={{ width: `${read * 100}%` }} />
          </span>
        )}
        {entry.status === 'completed' && (
          <span className={styles.done} aria-hidden="true">
            ✓
          </span>
        )}
      </span>
      <span className={styles.name} lang={language ?? undefined}>
        {title.name}
      </span>
      {entry.rating && (
        <>
          {' '}
          <span className="visually-hidden">{starsWords(entry.rating.value, words)}</span>
        </>
      )}{' '}
      <span className={styles.facts}>{factsOf(item, words)}</span>
    </Link>
  );
}

/** Takes the place of a card while it loads. */
export function LibraryCardSkeleton() {
  return (
    <span className={styles.card}>
      <Skeleton className={styles.coverSkeleton} />
      <Skeleton className={styles.nameSkeleton} />
      <Skeleton className={styles.factsSkeleton} />
    </span>
  );
}

/**
 * "Page 120 of 640" for a book with a page saved; for a series started and not finished, "Next:
 * S1 · E4", or "3 / 62 episodes" when there is no next; else "Series · 2008".
 */
function factsOf({ entry, title, progress }: LibraryItem, words: Words): string {
  if (title.mediaType === 'book' && entry.currentPage !== null) {
    return formatReading(
      {
        currentPage: entry.currentPage,
        pageTotal: entry.pageTotal,
        pageCount: title.pageCount,
      },
      words,
    );
  }
  if (progress && progress.watchedCount > 0 && entry.status !== 'completed') {
    const { next, watchedCount, airedCount } = progress;
    return next
      ? words.library.next(String(next.season), String(next.episode))
      : words.library.episodesOf(
          formatNumber(watchedCount, words),
          formatNumber(airedCount, words),
        );
  }
  return [words.mediaTypes[title.mediaType].one, title.year].filter(Boolean).join(' · ');
}

/** How much of a series started and not finished is watched, from 0 to 1; null if none. */
function watchedOf({ entry, progress }: LibraryItem): number | null {
  if (!progress || progress.watchedCount === 0 || progress.airedCount === 0) return null;
  if (entry.status === 'completed') return null;
  return Math.min(progress.watchedCount / progress.airedCount, 1);
}

/** How much of a book is read, from 0 to 1; null if not known. */
function readOf({ entry, title }: LibraryItem): number | null {
  if (title.mediaType !== 'book' || entry.currentPage === null) return null;
  const pages = entry.pageTotal ?? title.pageCount;
  return pages ? Math.min(entry.currentPage / pages, 1) : null;
}

function previewOf({ id, mediaType, name, year, coverUrl }: LibraryItem['title']): TitlePreview {
  return { id, mediaType, name, year, coverUrl };
}
