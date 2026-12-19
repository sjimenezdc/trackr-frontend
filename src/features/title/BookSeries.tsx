import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import type { SeriesBooks, Title, TitlePreview } from '../../api/types';
import { formatNumber } from '../../lib/format';
import { useWords } from '../../lib/words/context';
import { Poster } from '../../ui/Poster';
import row from '../../ui/row.module.css';
import { Section } from '../../ui/Section';
import shelf from './Adaptations.module.css';
import styles from './BookSeries.module.css';

/** Where the header's series line takes you. */
export const BOOK_SERIES_ID = 'book-series';

interface Props {
  series: SeriesBooks;
  /** The book whose page this is: marked, not a link. */
  titleId: string;
  /** What the names are in (`Content-Language`), for screen readers; null if unknown. */
  language: string | null;
}

/** Whether there is a series to show: a series of one book says nothing the header doesn't. */
export function hasSeriesToShow(series: SeriesBooks): boolean {
  return series.name !== null && series.books.length > 1;
}

/**
 * The books of a book's series, in order, with this one marked and scrolled into view
 * (book-series.md BS-D9). Nothing if it is in none, or alone in it.
 */
export function BookSeries({ series, titleId, language }: Props) {
  const words = useWords();
  const list = useRef<HTMLUListElement>(null);
  const current = useRef<HTMLLIElement>(null);

  useEffect(() => {
    // Sideways only, inside the row: the page itself doesn't move.
    const shelfRow = list.current;
    const here = current.current;
    if (!shelfRow || !here || shelfRow.scrollWidth <= shelfRow.clientWidth) return;
    const rowBox = shelfRow.getBoundingClientRect();
    const box = here.getBoundingClientRect();
    shelfRow.scrollLeft += box.left - rowBox.left - (rowBox.width - box.width) / 2;
  }, [series, titleId]);

  if (series.name === null || !hasSeriesToShow(series)) return null;
  const first = series.books[0];
  const last = series.books.at(-1);
  const range =
    series.total > series.books.length && first && last
      ? words.title.seriesRange(first.position, last.position, formatNumber(series.total, words))
      : null;

  return (
    <Section
      id={BOOK_SERIES_ID}
      title={words.title.seriesHeading(series.name)}
      action={range && <p className={styles.range}>{range}</p>}
    >
      <ul ref={list} className={`${row.row} ${shelf.row}`}>
        {series.books.map(({ position, title }) => {
          const here = title.id === titleId;
          return (
            <li key={title.id} ref={here ? current : undefined}>
              {here ? (
                <div className={`${shelf.card} ${styles.here}`} aria-current="page">
                  <Cover title={title} />
                  <span className={shelf.name} lang={language ?? undefined}>
                    {title.name}
                  </span>{' '}
                  <span className={shelf.facts}>
                    {words.title.bookInSeries(position)} · {words.title.thisBook}
                  </span>
                </div>
              ) : (
                <Link
                  className={shelf.card}
                  to={`/title/${title.id}`}
                  state={{ preview: previewOf(title) }}
                >
                  <Cover title={title} />
                  <span className={shelf.name} lang={language ?? undefined}>
                    {title.name}
                  </span>{' '}
                  <span className={shelf.facts}>{words.title.bookInSeries(position)}</span>
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

function Cover({ title }: { title: Title }) {
  return (
    <span className={shelf.cover}>
      <Poster id={title.id} name={title.name} coverUrl={title.coverUrl} />
    </span>
  );
}

function previewOf({ id, mediaType, name, year, coverUrl }: Title): TitlePreview {
  return { id, mediaType, name, year, coverUrl };
}
