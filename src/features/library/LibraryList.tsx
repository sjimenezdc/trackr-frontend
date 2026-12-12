import { Link } from 'react-router';
import type { LibraryItem, TitlePreview } from '../../api/types';
import { ENTRY_STATUSES } from '../../lib/entryStatus';
import { formatReading } from '../../lib/format';
import { MEDIA_TYPES } from '../../lib/mediaType';
import panel from '../../ui/panel.module.css';
import { Poster } from '../../ui/Poster';
import { Skeleton } from '../../ui/Skeleton';
import styles from './LibraryList.module.css';

const PLACEHOLDERS = [1, 2, 3, 4, 5, 6];

interface Props {
  items: readonly LibraryItem[];
  /** Says each one's status: when the list shows all of them. */
  withStatus: boolean;
  /** What the names are in (`Content-Language`), for screen readers; null if unknown. */
  language?: string | null;
}

/** Titles on the user's list, as rows. */
export function LibraryList({ items, withStatus, language = null }: Props) {
  return (
    <ul className={`${panel.panel} ${styles.list}`}>
      {items.map(({ entry, title }) => (
        <li key={title.id} className={styles.row}>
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
                lang={language ?? undefined}
              >
                {title.name}
              </Link>
            </h2>
            <p className={styles.facts}>
              {[
                MEDIA_TYPES[title.mediaType].one,
                title.year,
                withStatus ? ENTRY_STATUSES[entry.status] : null,
                pageOf({ entry, title }),
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Takes the place of the list while it loads. */
export function LibraryListSkeleton() {
  return (
    <div
      className={`${panel.panel} ${styles.list}`}
      aria-hidden="true"
      data-testid="library-skeleton"
    >
      {PLACEHOLDERS.map((key) => (
        <div key={key} className={styles.row}>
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

/** "Page 120 of 605" for a book with a page saved. */
function pageOf({ entry, title }: LibraryItem): string | null {
  if (title.mediaType !== 'book' || entry.currentPage === null) return null;
  return formatReading({
    currentPage: entry.currentPage,
    pageTotal: entry.pageTotal,
    pageCount: title.pageCount,
  });
}

function previewOf({ id, mediaType, name, year, coverUrl }: LibraryItem['title']): TitlePreview {
  return { id, mediaType, name, year, coverUrl };
}
