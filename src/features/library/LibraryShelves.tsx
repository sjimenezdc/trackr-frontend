import { useId } from 'react';
import { Link } from 'react-router';
import type { LibraryPage } from '../../api/types';
import { ENTRY_STATUSES, type EntryStatusName } from '../../lib/entryStatus';
import { ratingNumber, starsWords } from '../../lib/rating';
import { useWords } from '../../lib/words/context';
import type { Words } from '../../lib/words/index';
import { Poster } from '../../ui/Poster';
import { Skeleton } from '../../ui/Skeleton';
import { LibraryCard, LibraryCardSkeleton } from './LibraryCard';
import styles from './LibraryShelves.module.css';

/** The first page of each status. */
export type Shelves = Record<EntryStatusName, LibraryPage>;

/** Each a shelf of its own, in this order. */
const SHELVES = ['in_progress', 'planned', 'completed'] as const;
/** Together in one list, after the shelves. */
const REST = ['paused', 'dropped', 'repeating'] as const;
const REST_ID = 'shelf-rest';

const PLACEHOLDERS = [1, 2, 3, 4];

interface Props {
  shelves: Shelves;
  language: string | null;
}

/** The user's list, a shelf per status, with a bar that jumps to them. */
export function LibraryShelves({ shelves, language }: Props) {
  const { entry, library } = useWords();
  const present = (status: EntryStatusName) => shelves[status].items.length > 0;
  const statuses = (Object.keys(ENTRY_STATUSES) as EntryStatusName[]).filter(present);
  const rest = REST.filter(present);

  return (
    <>
      {statuses.length > 1 && (
        <nav className={styles.jump} aria-label={library.statuses}>
          {statuses.map((status) => (
            <a
              key={status}
              className={styles.jumpLink}
              href={`#${(REST as readonly string[]).includes(status) ? REST_ID : `shelf-${status}`}`}
            >
              <span className={styles.dot} data-status={status} aria-hidden="true" />
              {entry.statuses[status]} <b>{countOf(shelves[status])}</b>
            </a>
          ))}
        </nav>
      )}
      {SHELVES.filter(present).map((status) => (
        <Shelf key={status} status={status} page={shelves[status]} language={language} />
      ))}
      {rest.length > 0 && <Rest shelves={shelves} statuses={rest} language={language} />}
    </>
  );
}

function Shelf({
  status,
  page,
  language,
}: {
  status: EntryStatusName;
  page: LibraryPage;
  language: string | null;
}) {
  const { entry, library } = useWords();
  const heading = useId();
  const name = entry.statuses[status];
  const one = page.items.length === 1 && page.nextCursor === null;

  return (
    <section className={styles.shelf} id={`shelf-${status}`} aria-labelledby={heading}>
      <div className={styles.head}>
        <span className={styles.dot} data-status={status} aria-hidden="true" />
        <h2 id={heading}>{name}</h2>
        <span className={styles.count}>
          {countOf(page)}{' '}
          <span className="visually-hidden">{one ? library.titles.one : library.titles.other}</span>
        </span>
        <Link className={styles.all} to={`?status=${status}`}>
          {library.seeAll} <span className="visually-hidden">{name.toLowerCase()}</span> ›
        </Link>
      </div>
      <ul className={styles.row}>
        {page.items.map((item) => (
          <li key={item.title.id}>
            <LibraryCard item={item} language={language} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Paused, dropped and repeating titles, which are few: one list, each saying its status. */
function Rest({
  shelves,
  statuses,
  language,
}: {
  shelves: Shelves;
  statuses: readonly EntryStatusName[];
  language: string | null;
}) {
  const words = useWords();
  const { entry: say, library } = words;
  const heading = useId();
  const items = statuses.flatMap((status) => shelves[status].items);
  const more = statuses.filter((status) => shelves[status].nextCursor !== null);

  return (
    <section className={styles.shelf} id={REST_ID} aria-labelledby={heading}>
      <div className={styles.head}>
        <h2 id={heading}>
          {listOf(
            statuses.map((status) => say.statuses[status]),
            words,
          )}
        </h2>
      </div>
      <ul className={styles.rest}>
        {items.map(({ entry, title }) => (
          <li key={title.id}>
            <Link
              className={styles.restRow}
              to={`/title/${title.id}`}
              state={{
                preview: {
                  id: title.id,
                  mediaType: title.mediaType,
                  name: title.name,
                  year: title.year,
                  coverUrl: title.coverUrl,
                },
              }}
            >
              <span className={styles.restCover}>
                <Poster id={title.id} name={title.name} coverUrl={title.coverUrl} />
              </span>
              <span className={styles.restText}>
                <span className={styles.restName} lang={language ?? undefined}>
                  {title.name}
                </span>{' '}
                <span className={styles.restStatus}>
                  {say.statuses[entry.status]}
                  {entry.rating && (
                    <>
                      {' · '}
                      <span aria-hidden="true">★ {ratingNumber(entry.rating.value)}</span>
                      <span className="visually-hidden">
                        {starsWords(entry.rating.value, words)}
                      </span>
                    </>
                  )}
                </span>
              </span>
              <span className={styles.dot} data-status={entry.status} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
      {more.map((status) => (
        <Link key={status} className={styles.restMore} to={`?status=${status}`}>
          {library.seeAll} {say.statuses[status].toLowerCase()} ›
        </Link>
      ))}
    </section>
  );
}

/** Takes the place of the shelves while they load. */
export function LibraryShelvesSkeleton() {
  return (
    <div aria-hidden="true" data-testid="library-skeleton">
      <Skeleton className={styles.jumpSkeleton} />
      {[1, 2].map((shelf) => (
        <div key={shelf} className={styles.shelf}>
          <Skeleton className={styles.headSkeleton} />
          <div className={styles.row}>
            {PLACEHOLDERS.map((key) => (
              <LibraryCardSkeleton key={key} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/** "3", or "20+" when there are more than came. */
function countOf({ items, nextCursor }: LibraryPage): string {
  return `${items.length}${nextCursor === null ? '' : '+'}`;
}

/** "Paused", "Paused and dropped", "Paused, dropped and repeating", in `words`. */
function listOf(names: readonly string[], words: Words): string {
  const [first = '', ...others] = names.map((name, index) =>
    index === 0 ? name : name.toLowerCase(),
  );
  if (others.length === 0) return first;
  return `${[first, ...others.slice(0, -1)].join(', ')} ${words.library.and} ${others.at(-1)}`;
}
